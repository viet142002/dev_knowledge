import { useQuery } from "@tanstack/react-query";
import { publicQueries } from "../../api/queries";

export const useArticle = (slug: string) => useQuery(publicQueries.item(slug));
