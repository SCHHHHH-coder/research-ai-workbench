import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { mergeFeedState } from "../lib/feeds";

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

async function uploadState(client, userId, state) {
  const { data, error } = await client
    .from(TABLE)
    .upsert(
      {
        user_id: userId,
        data: state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    )
    .select("revision, updated_at")
    .single();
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
  const skipUploadRef = useRef(false);
  const uploadTimerRef = useRef(null);
  const latestDataRef = useRef(data);

  useEffect(() => {
    latestDataRef.current = data;
  }, [data]);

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
      const { data: row, error } = await client
        .from(TABLE)
        .select("data, revision, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setStatus("error");
        setMessage(error.message);
        return;
      }

      if (row?.data) {
        skipUploadRef.current = true;
        setData((current) => mergeState(current, row.data));
        setLastSynced(row.updated_at || new Date().toISOString());
      } else {
        try {
          const uploaded = await uploadState(
            client,
            user.id,
            latestDataRef.current,
          );
          setLastSynced(uploaded.updated_at);
        } catch (uploadError) {
          if (!cancelled) {
            setStatus("error");
            setMessage(uploadError.message);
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
            skipUploadRef.current = true;
            setData((current) => mergeState(current, payload.new.data));
            setLastSynced(payload.new.updated_at || new Date().toISOString());
            setStatus("synced");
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
    if (!client || !user || !remoteReady) return undefined;
    if (skipUploadRef.current) {
      skipUploadRef.current = false;
      return undefined;
    }

    window.clearTimeout(uploadTimerRef.current);
    setStatus("syncing");
    uploadTimerRef.current = window.setTimeout(async () => {
      try {
        const uploaded = await uploadState(
          client,
          user.id,
          latestDataRef.current,
        );
        setLastSynced(uploaded.updated_at);
        setStatus("synced");
        setMessage("已同步到云端。");
      } catch (error) {
        setStatus("error");
        setMessage(error.message);
      }
    }, 900);

    return () => window.clearTimeout(uploadTimerRef.current);
  }, [client, data, remoteReady, setData, user]);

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
    const { data: row, error } = await client
      .from(TABLE)
      .select("data, updated_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }
    if (row?.data) {
      skipUploadRef.current = true;
      setData((current) => mergeState(current, row.data));
      setLastSynced(row.updated_at);
    }
    setStatus("synced");
    setMessage("已从云端拉取最新数据。");
  }

  return {
    configured: Boolean(config?.url && config?.anonKey),
    config,
    user,
    status,
    message,
    lastSynced,
    saveConfig,
    clearConfig,
    signIn,
    signUp,
    signOut,
    resendConfirmation,
    pullNow,
  };
}
