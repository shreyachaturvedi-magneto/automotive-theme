const STORAGE_KEY = 'apex.vehicle';

const subscribers = new Set();

const notify = () => {
  const vehicle = getVehicle();
  subscribers.forEach((fn) => {
    try {
      fn(vehicle);
    } catch {
      // subscriber errors must not break the store
    }
  });
};

export function getVehicle() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const { year, make, model } = parsed;
    if (!year || !make || !model) return null;
    return { year: String(year), make: String(make), model: String(model) };
  } catch {
    return null;
  }
}

export function setVehicle(vehicle) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(vehicle));
  } catch {
    // storage unavailable (private mode etc.) — keep in-memory only
  }
  notify();
}

export function clearVehicle() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  notify();
}

export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}
