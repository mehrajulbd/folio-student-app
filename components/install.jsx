"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { Button } from "./ui/button";
const State = createContext(null);
export function InstallProvider({ children }) {
  const [prompt, setPrompt] = useState(null),
    [installed, setInstalled] = useState(false);
  useEffect(() => {
    setInstalled(
      window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true,
    );
    const ready = (e) => {
        e.preventDefault();
        setPrompt(e);
      },
      done = () => {
        setInstalled(true);
        setPrompt(null);
      };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/student/sw.js", { scope: "/student" })
        .catch(() => {});
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  return (
    <State.Provider value={{ prompt, installed, setPrompt }}>
      {children}
    </State.Provider>
  );
}
export function InstallButton() {
  const { prompt, installed, setPrompt } = useContext(State);
  if (installed)
    return <p className="feedback">You are using the installed app.</p>;
  if (!prompt) return null;
  return (
    <Button
      onClick={async () => {
        await prompt.prompt();
        await prompt.userChoice;
        setPrompt(null);
      }}
    >
      Install Folio Student
    </Button>
  );
}
