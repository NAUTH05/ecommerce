import { useEffect, useState } from "react";
export async function api(path, method = "GET", data) {
  const headers = {};
  if (path !== "/catalog") {
    const { auth } = await import("../config/firebase");
    if (!auth.currentUser) throw Error("Please sign in.");
    headers.Authorization = "Bearer " + (await auth.currentUser.getIdToken());
  }
  const file = data instanceof File;
  if (data)
    headers["Content-Type"] = file
      ? { glb: "model/gltf-binary", gltf: "model/gltf+json", gif: "image/gif" }[
          data.name.split(".").pop().toLowerCase()
        ] || data.type
      : "application/json";
  const response = await fetch("/api" + path, {
    method,
    headers,
    body: file ? data : JSON.stringify(data),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Object.assign(
      Error(result?.error || "Connection interrupted. Please try again."),
      { status: response.status },
    );
  return result;
}
export function useResource(path) {
  const [value, set] = useState({}),
    [tick, reload] = useState(0);
  useEffect(() => {
    let active = true;
    api(path)
      .then((data) => {
        if (active) set({ path, data });
      })
      .catch((e) => {
        if (active) set({ path, error: e.message });
      });
    return () => {
      active = false;
    };
  }, [path, tick]);
  return {
    ...(value.path === path ? value : {}),
    retry: () => {
      set({});
      reload((n) => n + 1);
    },
  };
}
