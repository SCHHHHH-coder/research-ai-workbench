const DELETED = Symbol("deleted");

function equal(left, right) {
  if (Object.is(left, right)) return true;
  if (left === undefined || right === undefined) return false;
  return JSON.stringify(left) === JSON.stringify(right);
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function pathLabel(path) {
  return path.length ? path.join(".") : "工作台数据";
}

export function mergeThreeWay(base, local, remote, conflictChoice = "local") {
  const conflicts = [];

  function mergeNode(before, localValue, remoteValue, path) {
    if (equal(localValue, remoteValue)) return localValue;
    if (equal(before, localValue)) return remoteValue;
    if (equal(before, remoteValue)) return localValue;

    if (isPlainObject(before) && isPlainObject(localValue) && isPlainObject(remoteValue)) {
      const merged = {};
      const keys = new Set([
        ...Object.keys(before),
        ...Object.keys(localValue),
        ...Object.keys(remoteValue),
      ]);
      for (const key of keys) {
        const value = mergeNode(before[key], localValue[key], remoteValue[key], [
          ...path,
          key,
        ]);
        if (value !== DELETED && value !== undefined) merged[key] = value;
      }
      return merged;
    }

    if ([before, localValue, remoteValue].every(Array.isArray)) {
      const values = [before, localValue, remoteValue];
      if (values.every((list) => list.every((item) => item && item.id != null))) {
        const maps = values.map((list) => new Map(list.map((item) => [String(item.id), item])));
        const ids = new Set([...maps[1].keys(), ...maps[2].keys(), ...maps[0].keys()]);
        const merged = [];
        for (const id of ids) {
          const value = mergeNode(maps[0].get(id), maps[1].get(id), maps[2].get(id), [
            ...path,
            `id:${id}`,
          ]);
          if (value !== DELETED && value !== undefined) merged.push(value);
        }
        return merged;
      }
    }

    conflicts.push(pathLabel(path));
    return conflictChoice === "remote" ? remoteValue : localValue;
  }

  const value = mergeNode(base, local, remote, []);
  return { value, conflicts: [...new Set(conflicts)] };
}
