// Stage 53: a copy object that always reads the language in use. Every screen
// keeps importing `copy` and reading `copy.home.title` as before; the read goes
// to the current language at that moment, so a section kept in a module-level
// constant (`const t = copy.glp1`) still follows a change of language, and so
// do functions (`copy.protein.toGo(38)`) and lists (`copy.weekdays[0]`).
//
// The English copy is the frame: its keys, list lengths and functions are what
// exist. A value the other language is missing falls back to English, and a
// test makes sure none is missing.

type Path = readonly PropertyKey[];

function at(root: unknown, path: Path): unknown {
  let value = root;
  for (const key of path) {
    if (value === null || value === undefined) return undefined;
    value = (value as Record<PropertyKey, unknown>)[key];
  }
  return value;
}

const own = (target: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(target, key);

/**
 * `tidy` runs on every sentence a copy function builds, for fixes that only
 * show once the pieces are put together (a Spanish clock like "2 p. m." at the
 * end of a sentence would otherwise end in two periods).
 */
export function liveCopy<T extends object>(english: T, current: () => T, tidy: (text: string) => string = (text) => text): T {
  const nodes = new Map<string, unknown>();
  const idOf = (path: Path) => path.map(String).join('\u0001');

  const valueAt = (path: Path): unknown => {
    const value = at(current(), path);
    return value === undefined ? at(english, path) : value;
  };

  function child(path: Path, frame: unknown): unknown {
    if (typeof frame === 'function') {
      const id = idOf(path);
      let fn = nodes.get(id);
      if (!fn) {
        fn = (...args: unknown[]) => {
          const live = valueAt(path);
          const result: unknown = (typeof live === 'function' ? live : frame)(...args);
          return typeof result === 'string' ? tidy(result) : result;
        };
        nodes.set(id, fn);
      }
      return fn;
    }
    if (frame !== null && typeof frame === 'object') return node(path, frame);
    return valueAt(path);
  }

  function node(path: Path, frame: object): unknown {
    const id = idOf(path);
    const cached = nodes.get(id);
    if (cached) return cached;
    const proxy = new Proxy(frame, {
      get(target, key, receiver) {
        // Array methods, toString and friends work on the proxy itself, so
        // `copy.weekdays.map(...)` reads each day through it.
        if (typeof key === 'symbol' || !own(target, key)) return Reflect.get(target, key, receiver);
        return child([...path, key], (target as Record<PropertyKey, unknown>)[key]);
      },
      getOwnPropertyDescriptor(target, key) {
        const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
        if (!descriptor || typeof key === 'symbol' || !('value' in descriptor)) return descriptor;
        return { ...descriptor, value: child([...path, key], descriptor.value) };
      },
      set() {
        return false;
      },
      deleteProperty() {
        return false;
      },
    });
    nodes.set(id, proxy);
    return proxy;
  }

  return node([], english) as T;
}
