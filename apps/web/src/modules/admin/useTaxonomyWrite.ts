import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { keys } from "../../api/queryKeys";

/** Writes to categories or tags, one at a time, and reloads that list afterwards. */
export function useTaxonomyWrite(name: "categories" | "tags") {
  const queryClient = useQueryClient();
  const inFlight = useRef(false);
  const write = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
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
    send(action: () => Promise<unknown>, onSuccess?: () => void) {
      if (inFlight.current) return;
      inFlight.current = true;
      write.mutate(action, { onSuccess });
    },
  };
}
