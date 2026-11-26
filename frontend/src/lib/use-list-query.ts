"use client";

import { useState, useDeferredValue, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Paginated } from "@/lib/types";
import { DEFAULT_PAGE_SIZE } from "@/lib/constants";

function buildUrl(
  endpoint: string,
  page: number,
  search: string,
  extraFilters: Record<string, string | undefined>
): string {
  let url = `${endpoint}?page=${page}&page_size=${DEFAULT_PAGE_SIZE}`;
  if (search) url += `&search=${encodeURIComponent(search)}`;
  for (const [key, value] of Object.entries(extraFilters)) {
    if (value) url += `&${key}=${value}`;
  }
  return url;
}

/**
 * الگوی مشترک لیست‌ها (leads/customers): صفحه + جستجو با debounce (useDeferredValue)
 * + فیلترهای اضافی؛ تغییر جستجو/فیلتر صفحه را به ۱ برمی‌گرداند.
 */
export function useListQuery<T>(
  endpoint: string,
  extraFilters: Record<string, string | undefined> = {}
) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const isFirstMount = useRef(true);
  const extraFiltersJson = JSON.stringify(extraFilters);

  // Reset pagination to page 1 whenever search query or filters change (T020)
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    setPage(1);
  }, [deferredSearch, extraFiltersJson]);

  const baseKey = endpoint.replace(/^\//, "");
  const query = useQuery<Paginated<T>, Error>({
    queryKey: [baseKey, page, deferredSearch, extraFilters],
    queryFn: () => apiFetch<Paginated<T>>(buildUrl(endpoint, page, deferredSearch, extraFilters)),
  });

  return { page, setPage, search, setSearch, ...query };
}
