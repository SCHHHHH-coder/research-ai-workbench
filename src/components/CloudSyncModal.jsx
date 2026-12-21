import { useEffect, useRef, useState } from "react";
import {
  Cloud,
  Copy,
  LogIn,
  LogOut,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { CLOUD_SYNC_SQL } from "../hooks/useCloudSync";
import { createInitialData } from "../lib/data";
import { makeBackup, readBackupContents } from "../lib/backup";
import { Field, Modal, Pill } from "./ui";
import { formatShortDateTime } from "../lib/date";

const statusLabel = {
  disabled: "未配置",
  signedOut: "未登录",
  syncing: "同步中",
  synced: "已同步",
  conflict: "需要处理冲突",
  offline: "网络离线",
  error: "同步异常",
};

const statusTone = {
  disabled: "neutral",
  signedOut: "neutral",
  syncing: "blue",
  synced: "teal",
  conflict: "danger",
  offline: "danger",
  error: "danger",
};

export default function CloudSyncModal({ open, onClose, cloud, data, setData }) {
  const [configForm, setConfigForm] = useState({
    url: cloud.config?.url || "",
    anonKey: cloud.config?.anonKey || "",
  });
  const [authForm, setAuthForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const backupInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setConfigForm({
      url: cloud.config?.url || "",
      anonKey: cloud.config?.anonKey || "",
    });
    setError("");
  }, [cloud.config, open]);

  async function saveConfig(event) {
    event.preventDefault();
    setError("");
    if (!configForm.url.trim() || !configForm.anonKey.trim()) {
      setError("请填写 Supabase Project URL 和 Publishable key。");
      return;
    }
    cloud.saveConfig(configForm);
  }

  async function submitAuth(mode) {
    const email = authForm.email.trim();
    const password = authForm.password;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("请输入有效的邮箱地址。");
      return;
    }
    if (password.length < 6) {
      setError("密码至少需要 6 位。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "signIn") {
        await cloud.signIn(email, password);
      } else {
        await cloud.signUp(email, password);
      }
      setAuthForm((current) => ({ ...current, password: "" }));
    } catch (authError) {
      setError(authError.message);
    } finally {
      setBusy(false);
    }
  }

  async function copySql() {
    await navigator.clipboard.writeText(CLOUD_SYNC_SQL);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  function exportBackup() {
    const contents = JSON.stringify(makeBackup(data), null, 2);
    const blob = new Blob([contents], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `research-workbench-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importBackup(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    try {
      const backup = JSON.parse(await file.text());
      if (backup?.format === "research-ai-workbench" && backup.version > 1) {
        throw new Error("此备份由更新版本的工作台导出，请先更新工作台再恢复。");
      }
      const restored = readBackupContents(backup, createInitialData());
      if (!window.confirm("恢复备份会替换当前设备的工作台数据。确定继续吗？")) return;
      setData(restored);
      setError("");
    } catch (importError) {
      setError(`恢复失败：${importError.message}`);
    }
  }

  return (
    <Modal
      open={open}
      title="云端同步"
      description="使用 Supabase 账号在电脑、iPad 和其他设备之间同步工作台数据。"
      onClose={onClose}
      footer={
        <button className="button button-secondary" type="button" onClick={onClose}>
          关闭
        </button>
      }
    >
      <div className="cloud-sync-status">
        <div className="cloud-sync-status-icon">
          <Cloud size={21} />
        </div>
        <div>
          <strong>{cloud.user?.email || "Supabase 云同步"}</strong>
          <p>
            {cloud.user
              ? cloud.lastSynced
                ? `最近同步：${formatShortDateTime(cloud.lastSynced)}`
                : "登录成功，正在准备同步。"
              : "登录后，各设备使用同一个云端数据源。"}
          </p>
        </div>
        <Pill tone={statusTone[cloud.status] || "neutral"}>
          {statusLabel[cloud.status] || cloud.status}
        </Pill>
      </div>

      {cloud.message ? <div className="inline-message">{cloud.message}</div> : null}
      {error ? <div className="inline-message cloud-error">{error}</div> : null}

      {cloud.pendingConflict ? (
        <section className="cloud-conflict-panel">
          <div>
            <strong>两台设备改动了相同内容</strong>
            <p>互不冲突的修改已经合并。请选择下列冲突内容采用哪个版本：</p>
          </div>
          <ul>
            {cloud.pendingConflict.paths.slice(0, 6).map((path) => (
              <li key={path}>{path}</li>
            ))}
          </ul>
          <div className="cloud-conflict-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={() => cloud.resolveConflict("local")}
            >
              保留并同步本机修改
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => cloud.resolveConflict("remote")}
            >
              使用云端冲突内容
            </button>
          </div>
          <p>选择云端后，也会继续保留并同步两边互不冲突的修改。</p>
        </section>
      ) : null}

      {!cloud.configured ? (
        <>
          <section className="cloud-setup-section">
            <h3>1. 创建 Supabase 项目并配置数据库</h3>
            <p>
              在 Supabase 项目的 SQL Editor 中执行以下脚本。它只允许当前登录用户访问自己的数据。
            </p>
            <div className="cloud-sql-block">
              <pre>{CLOUD_SYNC_SQL}</pre>
              <button className="button button-secondary" type="button" onClick={copySql}>
                <Copy size={15} /> {copied ? "已复制" : "复制 SQL"}
              </button>
            </div>
          </section>

          <form className="cloud-config-form" onSubmit={saveConfig}>
            <h3>2. 填写 Supabase 连接信息</h3>
            <Field label="Project URL">
              <input
                value={configForm.url}
                onChange={(event) =>
                  setConfigForm({ ...configForm, url: event.target.value })
                }
                placeholder="https://xxxx.supabase.co"
              />
            </Field>
            <Field
              label="Publishable key（可发布密钥）"
              hint="使用 sb_publishable_...，不要填写 sb_secret_... 或 service_role key。"
            >
              <textarea
                rows="3"
                value={configForm.anonKey}
                onChange={(event) =>
                  setConfigForm({ ...configForm, anonKey: event.target.value })
                }
                placeholder="sb_publishable_..."
              />
            </Field>
            <button className="button button-primary" type="submit">
              <Cloud size={16} /> 保存云端配置
            </button>
          </form>
        </>
      ) : !cloud.user ? (
        <section className="cloud-auth-section">
          <div className="cloud-auth-copy">
            <h3>登录云端账号</h3>
            <p>首次使用可以直接注册。若 Supabase 开启了邮箱验证，需要先点击验证邮件。</p>
          </div>
          <div className="form-grid two">
            <Field label="邮箱">
              <input
                type="email"
                value={authForm.email}
                onChange={(event) => {
                  setAuthForm({ ...authForm, email: event.target.value });
                  setError("");
                }}
                placeholder="name@example.com"
              />
            </Field>
            <Field label="密码">
              <input
                type="password"
                value={authForm.password}
                onChange={(event) => {
                  setAuthForm({ ...authForm, password: event.target.value });
                  setError("");
                }}
                placeholder="至少 6 位"
              />
            </Field>
          </div>
          <div className="cloud-auth-actions">
            <button
              className="button button-primary"
              type="button"
              disabled={busy}
              onClick={() => submitAuth("signIn")}
            >
              <LogIn size={16} /> 登录并同步
            </button>
            <button
              className="button button-secondary"
              type="button"
              disabled={busy}
              onClick={() => submitAuth("signUp")}
            >
              <UserPlus size={16} /> 注册账号
            </button>
            <button
              className="button button-secondary"
              type="button"
              disabled={busy}
              onClick={async () => {
                const email = authForm.email.trim();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                  setError("请先填写有效邮箱，再重发确认邮件。");
                  return;
                }
                setBusy(true);
                setError("");
                try {
                  await cloud.resendConfirmation(email);
                } catch (resendError) {
                  setError(resendError.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <RefreshCw size={16} /> 重发确认邮件
            </button>
          </div>
        </section>
      ) : (
        <section className="cloud-account-actions">
          <button
            className="button button-primary"
            type="button"
            onClick={cloud.pullNow}
          >
            <RefreshCw size={16} /> 立即拉取云端数据
          </button>
          <button className="button button-secondary" type="button" onClick={cloud.signOut}>
            <LogOut size={16} /> 退出登录
          </button>
        </section>
      )}

      {cloud.configured ? (
        <details className="cloud-config-details">
          <summary>修改 Supabase 连接配置</summary>
          <form className="cloud-config-form" onSubmit={saveConfig}>
            <Field label="Project URL">
              <input
                value={configForm.url}
                onChange={(event) =>
                  setConfigForm({ ...configForm, url: event.target.value })
                }
              />
            </Field>
            <Field label="Publishable key（可发布密钥）">
              <textarea
                rows="3"
                value={configForm.anonKey}
                onChange={(event) =>
                  setConfigForm({ ...configForm, anonKey: event.target.value })
                }
              />
            </Field>
            <div className="cloud-config-actions">
              <button className="button button-primary" type="submit">
                更新配置
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={cloud.clearConfig}
              >
                清除配置
              </button>
            </div>
          </form>
        </details>
      ) : null}

      <section className="cloud-backup-section">
        <div>
          <h3>本地备份</h3>
          <p>导出工作台记录，或从 JSON 备份恢复当前设备。备份文件不包含登录凭据。</p>
        </div>
        <div className="cloud-account-actions">
          <button className="button button-secondary" type="button" onClick={exportBackup}>
            导出备份
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => backupInputRef.current?.click()}
          >
            从备份恢复
          </button>
          <input
            ref={backupInputRef}
            className="visually-hidden"
            type="file"
            accept="application/json,.json"
            onChange={importBackup}
          />
        </div>
      </section>
    </Modal>
  );
}
