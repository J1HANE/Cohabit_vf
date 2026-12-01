import { useEffect, useState } from 'react';

export function useCurrentDay() {
  const [today, setToday] = useState(() => new Date().setHours(0, 0, 0, 0));

  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(now);
    nextMidnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => setToday(new Date().setHours(0, 0, 0, 0)), nextMidnight - now);
    return () => clearTimeout(timer);
  }, [today]);

  return today;
}
