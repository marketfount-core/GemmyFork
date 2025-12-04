import { useState, useEffect, useRef, useCallback } from 'react';

export function useIdle(timeout: number) {
  const [isIdle, setIsIdle] = useState(false);
  const lastActivity = useRef(Date.now());

  // Explicit reset function to manually dismiss the warning
  const reset = useCallback(() => {
    setIsIdle(false);
    lastActivity.current = Date.now();
  }, []);

  useEffect(() => {
    let timer: NodeJS.Timeout;

    const handleActivity = () => {
      // Only update activity timestamp if we are NOT yet idle.
      // If we ARE idle (warning is showing), we ignore mouse moves.
      if (!isIdle) {
        lastActivity.current = Date.now();
      }
    };

    const checkIdle = () => {
      const now = Date.now();
      
      // If already idle, stop the loop (wait for manual reset)
      if (isIdle) return;

      if (now - lastActivity.current > timeout) {
        setIsIdle(true);
      } else {
        timer = setTimeout(checkIdle, 1000);
      }
    };

    // Listeners
    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('click', handleActivity);
    window.addEventListener('scroll', handleActivity);

    // Start Check Loop
    timer = setTimeout(checkIdle, 1000);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('click', handleActivity);
      window.removeEventListener('scroll', handleActivity);
    };
  }, [timeout, isIdle]); 

  // Return both the state AND the reset function
  return { isIdle, reset };
}