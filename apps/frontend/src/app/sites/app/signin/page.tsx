"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

export default function LoginPage() {
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";

  useEffect(() => {
    const redirectUri = encodeURIComponent(`http://app.localhost${next.startsWith("/") ? next : `/${next}`}`);
    const keycloakUrl = `http://app.localhost/login/realms/pallad/protocol/openid-connect/auth?client_id=pallad-frontend&redirect_uri=${redirectUri}&response_type=code&scope=openid`;
    window.location.href = keycloakUrl;
  }, [next]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-sm border rounded-xl p-6">
        <h1 className="text-xl font-semibold">Redirection vers Keycloak...</h1>
      </div>
    </div>
  );
}