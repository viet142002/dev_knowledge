import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { api } from "../../api/client";
import { keys } from "../../api/queryKeys";

interface Request {
  path: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

/** Writes to categories or tags, one at a time, and reloads that list afterwards. */
export function useTaxonomyWrite(name: "categories" | "tags") {
  const queryClient = useQueryClient();
  const inFlight = useRef(false);
  const write = useMutation({
    mutationFn: ({ path, method, body }: Request) => api(path, { method, body }),
    // After a failure too: the usual cause is that the list on screen is out of date.
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: keys.taxonomy[name]() });
      inFlight.current = false;
    },
  });
  return {
    error: write.error,
    busy: write.isPending,
    reset: write.reset,
    send(request: Request, onSuccess?: () => void) {
      if (inFlight.current) return;
      inFlight.current = true;
      write.mutate(request, { onSuccess });
    },
  };
}
