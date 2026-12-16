import { Button } from "@/components/ui/button";
import { DeleteShortcutDialog } from "@/features/shortcuts/components/delete-shortcut.dialog";
import { Trash, X } from "lucide-react";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  PageHeader,
  PageHeaderBackButton,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { SkeletonForm } from "@/components/custom/skeletons/skeleton-form";
import { productQueries } from "@/features/products/products.queries";
import { ShortcutForm } from "@/features/shortcuts/components/shortcut.form";
import { shortcutQueries } from "@/features/shortcuts/shortcuts.queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Suspense, useState } from "react";

export const Route = createFileRoute("/_app/dashboard/shortcuts/$id")({
  loader: ({ context, params }) => {
    void Promise.all([
      context.queryClient.prefetchQuery(
        shortcutQueries.getShortcutOptions(params.id),
      ),
      context.queryClient.prefetchQuery(productQueries.getProductsOptions()),
    ]);
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="@container flex flex-auto flex-col gap-6">
      <div className="split:hidden">
        <PageHeader>
          <PageHeaderBackButton />
          <PageHeaderTitle>Shortcut Details</PageHeaderTitle>
          <PageHeaderDescription>View and edit shortcut details</PageHeaderDescription>
        </PageHeader>
      </div>
      <Suspense fallback={<SkeletonForm fields={5} />}>
        <ShortcutDetailsContent />
      </Suspense>
    </div>
  );
}

function ShortcutDetailsContent() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const {
    data: [expectedError, shortcut],
    error: unexpectedError,
  } = useSuspenseQuery(shortcutQueries.getShortcutOptions(id));

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;
    const reason = expectedError.reason;
    switch (reason) {
      case "SHORTCUT_NOT_FOUND":
        title = "Shortcut not found";
        message = "The shortcut you are trying to edit does not exist.";
        break;
      case "SHORTCUT_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch the shortcut. Please try again!";
        break;
      default:
        title = "Unexpected error";
        message = `Something unexpected happened: ${reason satisfies never}. Please try again!`;
        break;
    }
    return (
      <ExpectedError>
        <ExpectedErrorTitle>{title}</ExpectedErrorTitle>
        <ExpectedErrorMessage>{message}</ExpectedErrorMessage>
      </ExpectedError>
    );
  }

  return (
    <>
      <div className="stacked:hidden flex items-center gap-2">
        <h2 className="mr-auto truncate text-xl font-semibold tracking-tight">
          {shortcut.name}
        </h2>
        <Button variant="destructive" onClick={() => setDeleting(true)}>
          <Trash />
          Delete
        </Button>
        <DeleteShortcutDialog
          shortcutId={id}
          shortcutName={shortcut.name}
          open={deleting}
          onOpenChange={setDeleting}
          onDeleted={() =>
            void navigate({
              to: "/dashboard/shortcuts",
              replace: true,
              resetScroll: false,
              ignoreBlocker: true,
            })
          }
        />
        <Button asChild variant="ghost" size="icon">
          <Link
            to="/dashboard/shortcuts"
            resetScroll={false}
            aria-label="Close shortcut details"
          >
            <X />
          </Link>
        </Button>
      </div>
      <ShortcutForm key={shortcut.id} shortcut={shortcut} />
    </>
  );
}
