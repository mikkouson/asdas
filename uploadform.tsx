"use client";

import { showErrorToast } from "@/components/toast/error-toast";
import { showSuccessToast } from "@/components/toast/success-toast";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "@tanstack/react-router";
import { ArrowLeft, Pencil, Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { mutate } from "swr";
import useSWRMutation from "swr/mutation";
import { z } from "zod";
import FileUpload from "./file-upload";

const API_URL = "http://localhost/test/upload.php";

// Schema allows multiple files
const FormSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(2, { message: "Name must be at least 2 characters." }),
  path: z.array(z.instanceof(File)).optional(),
});

// Generic request helper
async function request(url: string, payload?: FormData | object) {
  const isFormData =
    typeof FormData !== "undefined" && payload instanceof FormData;

  const res = await fetch(url, {
    method: payload ? "POST" : "GET",
    body: payload
      ? isFormData
        ? (payload as FormData)
        : JSON.stringify(payload)
      : undefined,
    headers: isFormData
      ? { accept: "application/json" }
      : { accept: "application/json", "Content-Type": "application/json" },
  });

  if (!res.ok) {
    throw new Error(`HTTP error! status: ${res.status}`);
  }

  const data = await res.json();
  if (data && data.success === false) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

const addTaskFetcher = (url: string, { arg }: { arg: FormData }) =>
  request(url, arg);

function useAddTask() {
  return useSWRMutation(API_URL, addTaskFetcher, {
    onSuccess: () => {
      showSuccessToast("Files uploaded successfully");
      mutate(API_URL);
    },
    onError: (err: any) => {
      showErrorToast(err?.message || "Failed to upload files");
    },
  });
}

export function UploadForm({
  taskData,
  action,
}: {
  taskData?: any;
  action: "create" | "update";
}) {
  const router = useRouter();
  const { trigger: addTaskMutation, isMutating: isAdding } = useAddTask();

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      id: taskData?.id || 0,
      name: taskData?.name || "",
      path: [],
    },
  });

  async function onSubmit(data: z.infer<typeof FormSchema>) {
    const formData = new FormData();
    formData.append("name", data.name);

    // Append all selected files using file[]
    if (data.path?.length) {
      data.path.forEach((file) => {
        formData.append("file[]", file);
      });
    }

    if (action === "create") {
      await addTaskMutation(formData);
    } else {
      // Handle update here if needed
    }
  }

  return (
    <div className="min-h-screen py-8 px-4">
      <div>
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => router.navigate({ to: "/todolist" })}
            className="mb-4 -ml-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>

          <h1 className="text-3xl font-bold">
            {action === "create" ? "Create New Upload" : "Update Upload"}
          </h1>
          <p className="mt-2">
            {action === "create"
              ? "Upload files for a person"
              : "Update the files for a person"}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {action === "create" ? (
                <>
                  <Plus className="w-5 h-5" />
                  New Upload
                </>
              ) : (
                <>
                  <Pencil className="w-5 h-5" />
                  Update Upload
                </>
              )}
            </CardTitle>

            <CardDescription>
              {action === "create"
                ? "Fill in the details below to upload files for a person."
                : "Fill in the details below to update files for a person."}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="w-2/3 space-y-6"
              >
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Person's Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormDescription>
                        Enter the person's name for these files.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="path"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Files</FormLabel>
                      <FormControl>
                        <FileUpload
                          value={(field.value as File[] | undefined) ?? []}
                          onChange={field.onChange}
                          maxSizeBytes={10 * 1024 * 1024}
                          maxFiles={10}
                        />
                      </FormControl>
                      <FormDescription>
                        You can upload one or more files.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  disabled={form.formState.isSubmitting || isAdding}
                >
                  {form.formState.isSubmitting || isAdding
                    ? action === "create"
                      ? "Uploading..."
                      : "Updating..."
                    : action === "create"
                    ? "Upload"
                    : "Update"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
