export const BACKUP_FORMAT = "research-ai-workbench";
export const BACKUP_VERSION = 1;

function mergeDefaults(defaults, imported) {
  if (Array.isArray(defaults)) {
    return Array.isArray(imported) ? imported : defaults;
  }
  if (!defaults || typeof defaults !== "object") {
    return imported === undefined ? defaults : imported;
  }
  if (!imported || typeof imported !== "object" || Array.isArray(imported)) {
    return defaults;
  }

  const merged = { ...defaults };
  for (const [key, value] of Object.entries(imported)) {
    merged[key] = key in defaults ? mergeDefaults(defaults[key], value) : value;
  }
  return merged;
}

export function makeBackup(data) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function readBackupContents(value, defaults) {
  const data = value?.format === BACKUP_FORMAT ? value.data : value;
  if (
    !data ||
    typeof data !== "object" ||
    !data.workspace ||
    !Array.isArray(data.tasks) ||
    !data.profile ||
    !Array.isArray(data.competitions)
  ) {
    throw new Error("文件格式无效，请选择工作台导出的 JSON 备份。");
  }
  return mergeDefaults(defaults, data);
}
