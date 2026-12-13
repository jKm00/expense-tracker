import { useState } from "react";
import { LoaderButton } from "@/components/custom/loader.button";
import { authClient } from "@/features/auth/auth-client";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

export function SignOutButton() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);

  return (
    <LoaderButton
      isLoading={isLoading}
      onClick={async () => {
        setIsLoading(true);
        try {
          await authClient.signOut({
            fetchOptions: {
              onSuccess: () => {
                // Drop the cached (and persisted) data of the signed-out user,
                // including the cached layout session.
                queryClient.clear();
                navigate({ to: "/" });
              },
            },
          });
        } finally {
          setIsLoading(false);
        }
      }}
    >
      Sign out
    </LoaderButton>
  );
}
