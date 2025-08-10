"use client";

import useSWR from "swr";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, FolderOpen } from "lucide-react";
import { useRouter } from "@tanstack/react-router";

const API_URL = "http://localhost/test/get_persons.php";

// --- Types ---
type FileRow = {
  id: number;
  path: string;
  uploaded_at: string;
  file_url: string;
};

type PersonRow = {
  id: number;
  name: string;
  created_at: string;
  files: FileRow[];
};

// --- SWR fetcher ---
const fetcher = async (url: string) => {
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!data.success) throw new Error(data.message || "Failed to fetch data");
  return data.data as PersonRow[];
};

export default function PersonsWithFiles() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const {
    data: persons,
    error,
    isLoading,
  } = useSWR<PersonRow[]>(API_URL, fetcher);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return persons || [];
    return (persons || []).filter((p) => p.name.toLowerCase().includes(q));
  }, [persons, query]);

  if (isLoading) return <div className="p-6">Loading...</div>;
  if (error)
    return <div className="p-6 text-red-500">{(error as Error).message}</div>;

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="mb-8">
        <Button
          variant="ghost"
          onClick={() => router.navigate({ to: "/todolist" })}
          className="mb-4 -ml-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        <h1 className="text-3xl font-bold">Persons & Files</h1>
        <p className="mt-2 text-muted-foreground">
          A simple list of people and their uploaded files.
        </p>

        <div className="mt-4 max-w-md">
          <Input
            placeholder="Search by name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p>No persons found.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((person) => (
            <Card key={person.id} className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between">
                  <span>{person.name}</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    Added {new Date(person.created_at).toLocaleString()}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {person.files?.length ? (
                  <ul className="space-y-2">
                    {person.files.map((f) => (
                      <li
                        key={f.id}
                        className="flex items-center justify-between rounded-md border p-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {f.path}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Uploaded {new Date(f.uploaded_at).toLocaleString()}
                          </p>
                        </div>
                        <a href={f.file_url} target="_blank" rel="noreferrer">
                          <Button size="sm" variant="secondary">
                            <FolderOpen className="w-4 h-4 mr-2" />
                            Open
                          </Button>
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No files yet.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
