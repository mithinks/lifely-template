"use client";

// Small "Sign out" button for the footer.
import { useRouter } from "next/navigation";

export function SignOut() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/login", { method: "DELETE" });
        router.push("/login");
      }}
      style={{
        marginLeft: "var(--space-3)",
        minHeight: 44,
        padding: "0 var(--space-3)",
        border: "none",
        background: "transparent",
        color: "var(--text-muted)",
        textDecoration: "underline",
        cursor: "pointer",
      }}
    >
      Sign out
    </button>
  );
}
