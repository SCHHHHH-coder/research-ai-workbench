import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { mergeFeedState } from "../lib/feeds";
import { mergeThreeWay } from "../lib/syncMerge";

const CONFIG_KEY = "research-workbench-supabase";
const TABLE = "workbench_states";
const DEFAULT_CONFIG = {
  url: "https://urppiynrljgawqiqblch.supabase.co",
  anonKey: "sb_publishable_uBcgusRvYvEHASPbcXb2kQ_hHJEJdxU",
};

export const CLOUD_SYNC_SQL = `create table if not exists public.workbench_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.workbench_states enable row level security;

drop policy if exists "workbench read own" on public.workbench_states;
drop policy if exists "workbench insert own" on public.workbench_states;
drop policy if exists "workbench update own" on public.workbench_states;

create policy "workbench read own"
on public.workbench_states for select
using (auth.uid() = user_id);

create policy "workbench insert own"
on public.workbench_states for insert
with check (auth.uid() = user_id);

create policy "workbench update own"
on public.workbench_states for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create or replace function public.workbench_bump_revision()
returns trigger language plpgsql as $$
begin
  new.revision = old.revision + 1;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists workbench_states_bump_revision on public.workbench_states;
create trigger workbench_states_bump_revision
before update on public.workbench_states
for each row execute function public.workbench_bump_revision();

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'workbench_states'
  ) then
    alter publication supabase_realtime add table public.workbench_states;
  end if;
end $$;`;

function loadConfig() {
  try {
    const stored = localStorage.getItem(CONFIG_KEY);
    return stored ? JSON.parse(stored) : DEFAULT_CONFIG;
  } catch {
    return DEFAULT_CONFIG;
  }
}

function mergeState(current, remote) {
  if (!remote || typeof remote !== "object") return current;
  return {
    ...current,
    ...remote,
    profile: { ...current.profile, ...remote.profile },
    workspace: { ...current.workspace, ...remote.workspace },
    english: { ...current.english, ...remote.english },
    exams: { ...current.exams, ...remote.exams },
    workouts: { ...current.workouts, ...remote.workouts },
    readingBlog: {
      ...current.readingBlog,
      ...remote.readingBlog,
      suggestions: {
        ...current.readingBlog?.suggestions,
        ...remote.readingBlog?.suggestions,
      },
    },
    feed: mergeFeedState(current.feed, remote.feed),
    settings: { ...current.settings, ...remote.settings },
  };
}

async function readRemoteState(client, userId) {
  const { data, error } = await client
    .from(TABLE)
    .select("data, revision, updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function writeRemoteState(client, userId, state, expectedRevision) {
  let query = client.from(TABLE);
  if (expectedRevision == null) {
    query = query.insert({ user_id: userId, data: state });
  } else {
    query = query
      .update({ data: state })
      .eq("user_id", userId)
      .eq("revision", expectedRevision);
  }
  const { data, error } = await query
    .select("revision, updated_at")
    .maybeSingle();
  if (error?.code === "23505") return null;
  if (error) throw error;
  return data;
}

export function useCloudSync(data, setData) {
  const [config, setConfigState] = useState(loadConfig);
  const [client, setClient] = useState(null);
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(config ? "signedOut" : "disabled");
  const [message, setMessage] = useState("");
  const [lastSynced, setLastSynced] = useState("");
  const [remoteReady, setRemoteReady] = useState(false);
  const [pendingConflict, setPendingConflict] = useState(null);
  const skipUploadRef = useRef(false);
  const uploadTimerRef = useRef(null);
  const latestDataRef = useRef(data);
  const baseDataRef = useRef(null);
  const remoteRevisionRef = useRef(null);
  const pendingConflictRef = useRef(null);
  const syncInFlightRef = useRef(false);
  const queuedRemoteRef = useRef(null);

  useEffect(() => {
    latestDataRef.current = data;
  }, [data]);

  function mergeRemoteRow(remote) {
    if (!remote?.data) return;
    const merged = mergeThreeWay(
      baseDataRef.current || remote.data,
      latestDataRef.current,
      remote.data,
      "local",
    );
    if (merged.conflicts.length) {
      const conflict = {
        base: baseDataRef.current || remote.data,
        local: latestDataRef.current,
        remote,
        paths: merged.conflicts,
      };
      pendingConflictRef.current = conflict;
      setPendingConflict(conflict);
      setStatus("conflict");
      setMessage("另一台设备修改了相同内容，请选择要保留的版本。");
      return;
    }
    baseDataRef.current = remote.data;
    remoteRevisionRef.current = remote.revision;
    latestDataRef.current = merged.value;
    const unchanged = JSON.stringify(merged.value) === JSON.stringify(remote.data);
    skipUploadRef.current = unchanged;
    setData(merged.value);
    setLastSynced(remote.updated_at || new Date().toISOString());
    setStatus(unchanged ? "synced" : "syncing");
    setMessage(
      unchanged
        ? "已收到其他设备的更新。"
        : "已收到其他设备的更新，正在合并本机修改。",
    );
  }

  async function syncSnapshot(snapshot) {
    if (!client || !user || syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setStatus("syncing");
    try {
      let outgoing = snapshot;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const saved = await writeRemoteState(
          client,
          user.id,
          outgoing,
          remoteRevisionRef.current,
        );
        if (saved) {
          remoteRevisionRef.current = saved.revision;
          baseDataRef.current = outgoing;
          setLastSynced(saved.updated_at || new Date().toISOString());
          setStatus("synced");
          setMessage("已同步到云端。");

          if (JSON.stringify(latestDataRef.current) !== JSON.stringify(outgoing)) {
            const rebased = mergeThreeWay(
              outgoing,
              latestDataRef.current,
              outgoing,
              "local",
            ).value;
            latestDataRef.current = rebased;
            setData(rebased);
          }
          return;
        }

        const remote = await readRemoteState(client, user.id);
        if (!remote?.data) {
          remoteRevisionRef.current = null;
          baseDataRef.current = null;
          continue;
        }
        const base = baseDataRef.current || remote.data;
        const merged = mergeThreeWay(base, outgoing, remote.data, "local");
        if (merged.conflicts.length) {
          const conflict = {
            base,
            local: latestDataRef.current,
            remote,
            paths: merged.conflicts,
          };
          pendingConflictRef.current = conflict;
          setPendingConflict(conflict);
          setStatus("conflict");
          setMessage("检测到两台设备同时修改了相同内容，请选择要保留的版本。");
          return;
        }

        outgoing = merged.value;
        baseDataRef.current = remote.data;
        remoteRevisionRef.current = remote.revision;
      }
      throw new Error("云端连续发生更新，请点“立即拉取云端数据”后重试。");
    } catch (error) {
      setStatus(navigator.onLine === false ? "offline" : "error");
      setMessage(`同步失败：${error.message}`);
    } finally {
      syncInFlightRef.current = false;
      const queued = queuedRemoteRef.current;
      queuedRemoteRef.current = null;
      if (
        queued &&
        Number(queued.revision || 0) > Number(remoteRevisionRef.current || 0)
      ) {
        mergeRemoteRow(queued);
      }
    }
  }

  useEffect(() => {
    if (!config?.url || !config?.anonKey) {
      setClient(null);
      setStatus("disabled");
      return undefined;
    }

    let nextClient;
    try {
      nextClient = createClient(config.url, config.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      setClient(nextClient);
      setStatus("signedOut");
    } catch (error) {
      setClient(null);
      setStatus("error");
      setMessage(`云端配置无效：${error.message}`);
      return undefined;
    }

    let active = true;
    nextClient.auth.getSession().then(({ data: authData }) => {
      if (!active) return;
      const currentUser = authData.session?.user || null;
      setUser(currentUser);
      setStatus(currentUser ? "syncing" : "signedOut");
    });

    const {
      data: { subscription },
    } = nextClient.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user || null);
      setStatus(session?.user ? "syncing" : "signedOut");
      if (!session?.user) {
        baseDataRef.current = null;
        remoteRevisionRef.current = null;
        pendingConflictRef.current = null;
        queuedRemoteRef.current = null;
        setPendingConflict(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [config]);

  useEffect(() => {
    if (!client || !user) {
      setRemoteReady(false);
      return undefined;
    }

    let cancelled = false;
    setRemoteReady(false);
    setStatus("syncing");

    async function loadRemote() {
      let row;
      try {
        row = await readRemoteState(client, user.id);
      } catch (error) {
        if (cancelled) return;
        setStatus(navigator.onLine === false ? "offline" : "error");
        setMessage(`读取云端数据失败：${error.message}`);
        return;
      }
      if (cancelled) return;

      if (row?.data) {
        baseDataRef.current = row.data;
        remoteRevisionRef.current = row.revision;
        const merged = mergeState(latestDataRef.current, row.data);
        skipUploadRef.current = JSON.stringify(merged) === JSON.stringify(row.data);
        latestDataRef.current = merged;
        setData(merged);
        setLastSynced(row.updated_at || new Date().toISOString());
      } else {
        try {
          const initial = latestDataRef.current;
          const uploaded = await writeRemoteState(client, user.id, initial, null);
          if (!uploaded) {
            const appeared = await readRemoteState(client, user.id);
            if (appeared?.data) {
              baseDataRef.current = appeared.data;
              remoteRevisionRef.current = appeared.revision;
              const merged = mergeState(latestDataRef.current, appeared.data);
              skipUploadRef.current =
                JSON.stringify(merged) === JSON.stringify(appeared.data);
              latestDataRef.current = merged;
              setData(merged);
              setLastSynced(appeared.updated_at || new Date().toISOString());
            }
          } else {
            baseDataRef.current = initial;
            remoteRevisionRef.current = uploaded.revision;
            skipUploadRef.current = true;
            setLastSynced(uploaded.updated_at || new Date().toISOString());
          }
        } catch (uploadError) {
          if (!cancelled) {
            setStatus(navigator.onLine === false ? "offline" : "error");
            setMessage(`首次上传失败：${uploadError.message}`);
            return;
          }
        }
      }

      if (!cancelled) {
        setRemoteReady(true);
        setStatus("synced");
        setMessage("云端数据已加载。");
      }
    }

    loadRemote();

    const channel = client
      .channel(`workbench-state-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: TABLE,
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.new?.data) {
            if (syncInFlightRef.current) {
              if (
                !queuedRemoteRef.current ||
                Number(payload.new.revision || 0) >
                  Number(queuedRemoteRef.current.revision || 0)
              ) {
                queuedRemoteRef.current = payload.new;
              }
              return;
            }
            if (Number(payload.new.revision || 0) > Number(remoteRevisionRef.current || 0)) {
              mergeRemoteRow(payload.new);
            }
          }
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      client.removeChannel(channel);
    };
  }, [client, setData, user]);

  useEffect(() => {
    if (!client || !user || !remoteReady || pendingConflict) return undefined;
    if (skipUploadRef.current) {
      skipUploadRef.current = false;
      return undefined;
    }

    window.clearTimeout(uploadTimerRef.current);
    setStatus("syncing");
    uploadTimerRef.current = window.setTimeout(async () => {
      await syncSnapshot(latestDataRef.current);
    }, 900);

    return () => window.clearTimeout(uploadTimerRef.current);
  }, [client, data, pendingConflict, remoteReady, setData, user]);

  useEffect(() => {
    function handleOffline() {
      if (user) {
        setStatus("offline");
        setMessage("当前网络不可用，修改仍保存在本机；联网后会继续同步。");
      }
    }
    function handleOnline() {
      if (user && remoteReady && !pendingConflictRef.current) {
        void pullNow();
      }
    }
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [user, remoteReady]);

  function saveConfig(next) {
    const normalized = {
      url: next.url.trim().replace(/\/$/, ""),
      anonKey: next.anonKey.trim(),
    };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(normalized));
    setConfigState(normalized);
    setMessage("云端配置已保存，请登录账号。");
  }

  function clearConfig() {
    localStorage.removeItem(CONFIG_KEY);
    setConfigState(null);
    setClient(null);
    setUser(null);
    setRemoteReady(false);
    setStatus("disabled");
    setMessage("");
    pendingConflictRef.current = null;
    queuedRemoteRef.current = null;
    setPendingConflict(null);
    baseDataRef.current = null;
    remoteRevisionRef.current = null;
  }

  async function signIn(email, password) {
    if (!client) throw new Error("请先配置 Supabase。");
    setStatus("syncing");
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      setStatus("error");
      throw error;
    }
  }

  async function signUp(email, password) {
    if (!client) throw new Error("请先配置 Supabase。");
    setStatus("syncing");
    const { data: signUpData, error } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) {
      setStatus("error");
      throw error;
    }
    if (!signUpData.session) {
      setStatus("signedOut");
      setMessage("注册成功，请先在邮箱中完成验证，然后返回登录。");
    }
  }

  async function signOut() {
    if (!client) return;
    await client.auth.signOut();
    setUser(null);
    setRemoteReady(false);
    setStatus("signedOut");
    baseDataRef.current = null;
    remoteRevisionRef.current = null;
    pendingConflictRef.current = null;
    queuedRemoteRef.current = null;
    setPendingConflict(null);
  }

  async function resendConfirmation(email) {
    if (!client) throw new Error("请先配置 Supabase。");
    const { error } = await client.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) throw error;
    setMessage("确认邮件已重新发送，请检查收件箱和垃圾邮件。");
  }

  async function pullNow() {
    if (!client || !user) return;
    setStatus("syncing");
    try {
      const remote = await readRemoteState(client, user.id);
      if (remote?.data) {
        const merged = mergeThreeWay(
          baseDataRef.current || remote.data,
          latestDataRef.current,
          remote.data,
          "local",
        );
        if (merged.conflicts.length) {
          const conflict = {
            base: baseDataRef.current || remote.data,
            local: latestDataRef.current,
            remote,
            paths: merged.conflicts,
          };
          pendingConflictRef.current = conflict;
          setPendingConflict(conflict);
          setStatus("conflict");
          setMessage("检测到相同内容被两台设备同时修改，请选择要保留的版本。");
          return;
        }
        baseDataRef.current = remote.data;
        remoteRevisionRef.current = remote.revision;
        latestDataRef.current = merged.value;
        skipUploadRef.current = true;
        setData(merged.value);
        setLastSynced(remote.updated_at || new Date().toISOString());
        setStatus("synced");
        setMessage("云端更新已与本机未同步内容合并。");
        if (JSON.stringify(merged.value) !== JSON.stringify(remote.data)) {
          skipUploadRef.current = false;
          setStatus("syncing");
          await syncSnapshot(merged.value);
        }
        return;
      }
      setStatus("synced");
      setMessage("云端目前没有已保存的数据。");
    } catch (error) {
      setStatus(navigator.onLine === false ? "offline" : "error");
      setMessage(`拉取云端数据失败：${error.message}`);
    }
  }

  async function resolveConflict(choice) {
    const conflict = pendingConflictRef.current;
    if (!conflict || !client || !user) return;
    const merged = mergeThreeWay(
      conflict.base,
      latestDataRef.current,
      conflict.remote.data,
      choice,
    );
    remoteRevisionRef.current = conflict.remote.revision;
    baseDataRef.current = conflict.remote.data;
    pendingConflictRef.current = null;
    setPendingConflict(null);
    latestDataRef.current = merged.value;
    skipUploadRef.current = true;
    setData(merged.value);

    if (choice === "remote") {
      setLastSynced(conflict.remote.updated_at || new Date().toISOString());
      if (JSON.stringify(merged.value) !== JSON.stringify(conflict.remote.data)) {
        setStatus("syncing");
        setMessage("已采用云端冲突内容，并正在保存两边互不冲突的修改。");
        await syncSnapshot(merged.value);
      } else {
        setStatus("synced");
        setMessage("已采用云端冲突内容，并保留两边互不冲突的修改。");
      }
      return;
    }

    setStatus("syncing");
    setMessage("已合并本机版本，正在保存到云端。");
    await syncSnapshot(merged.value);
  }

  return {
    configured: Boolean(config?.url && config?.anonKey),
    config,
    user,
    status,
    message,
    lastSynced,
    pendingConflict,
    saveConfig,
    clearConfig,
    signIn,
    signUp,
    signOut,
    resendConfirmation,
    pullNow,
    resolveConflict,
  };
}
