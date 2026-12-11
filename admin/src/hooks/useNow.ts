import { useEffect, useState } from "react";

//Current time that updates itself: the live timers of the sessions tick without a request to the server
//"enabled: false" stops the interval
export function useNow(intervalMs = 1000, enabled = true): number {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (!enabled) return;
        const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
        return () => window.clearInterval(timer);
    }, [intervalMs, enabled]);

    return now;
}
