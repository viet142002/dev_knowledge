import { useSearchParams } from "react-router";
import { readFilters } from "./filters";
import { KnowledgeList } from "./KnowledgeList";

export function FavoritesPage() {
  const [params, setParams] = useSearchParams();
  const { page } = readFilters(params);

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Favorites</h1>
      <div className="mt-4">
        <KnowledgeList
          params={{ favorite: true, page }}
          emptyText="No favorites yet."
          onPage={(next) => setParams(next > 1 ? { page: String(next) } : {})}
        />
      </div>
    </>
  );
}
