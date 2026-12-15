import {
  FormField,
  FormFieldLabel,
  FormFieldError,
  FormDialog,
  FormActions,
} from "@/components/custom/form";
import { Fragment } from "react";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  PageHeader,
  PageHeaderActions,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { LoaderButton } from "@/components/custom/loader.button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  createIntegrationTokenSchema,
  type CreateIntegrationTokenDTO,
} from "@/features/integrations/integration.dtos";
import { integrationMutations } from "@/features/integrations/integration.mutations";
import { integrationQueries } from "@/features/integrations/integration.queries";
import type {
  IntegrationRequestLogListItem,
  IntegrationTokenMetadata,
} from "@/features/integrations/integration.models";
import { useInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  Copy,
  History,
  Info,
  MoreVertical,
  Plus,
  LoaderCircle,
  TerminalSquare,
  ShieldCheck,
  ShieldX,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

type HowItWorksTab = "overview" | "example" | "api";
type TokenExampleTab = "curl" | "javascript" | "python";

const integrationEndpointPath = "/api/integrations/transactions";
const integrationOriginPlaceholder = "https://ex.edvardsen.dev";

const integrationJsonExample = `{
  "provider": "apple_pay",
  "eventId": "apple-pay-2026-06-01-001",
  "amount": 149.90,
  "date": "2026-06-01T12:30:00+02:00",
  "store": "Joe & The Juice",
  "description": "Apple Pay card tap"
}`;

function getIntegrationEndpointUrl(origin: string | null) {
  const baseUrl = origin?.replace(/\/$/, "") || integrationOriginPlaceholder;
  return `${baseUrl}${integrationEndpointPath}`;
}

function useIntegrationEndpointUrl() {
  const [endpointUrl, setEndpointUrl] = useState(() =>
    getIntegrationEndpointUrl(null),
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    setEndpointUrl(getIntegrationEndpointUrl(window.location.origin));
  }, []);

  return endpointUrl;
}

function getCurlExample(token: string, endpointUrl: string) {
  return `curl -X POST "${endpointUrl}" \\
  -H "Authorization: Bearer ${token}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "provider": "apple_pay",
    "eventId": "apple-pay-2026-06-01-001",
    "amount": 149.90,
    "date": "2026-06-01T12:30:00+02:00",
    "store": "Joe & The Juice",
    "description": "Apple Pay card tap"
  }'`;
}

function getJsExample(token: string, endpointUrl: string) {
  return `await fetch("${endpointUrl}", {
  method: "POST",
  headers: {
    "Authorization": "Bearer ${token}",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    provider: "apple_pay",
    eventId: "apple-pay-2026-06-01-001",
    amount: 149.90,
    date: "2026-06-01T12:30:00+02:00",
    store: "Joe & The Juice",
    description: "Apple Pay card tap"
  })
});`;
}

function getPythonExample(token: string, endpointUrl: string) {
  return `import requests

response = requests.post(
    "${endpointUrl}",
    headers={
        "Authorization": "Bearer ${token}",
        "Content-Type": "application/json",
    },
    json={
        "provider": "apple_pay",
        "eventId": "apple-pay-2026-06-01-001",
        "amount": 149.90,
        "date": "2026-06-01T12:30:00+02:00",
        "store": "Joe & The Juice",
        "description": "Apple Pay card tap",
    },
)

print(response.status_code)
print(response.text)`;
}

export const Route = createFileRoute("/_app/dashboard/integrations")({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(
      integrationQueries.getIntegrationTokensOptions(),
    );
    void context.queryClient.prefetchInfiniteQuery(
      integrationQueries.getIntegrationRequestLogsOptions(null),
    );
  },
  component: RouteComponent,
});

function formatDateTime(value: Date | null) {
  if (!value) {
    return "Never";
  }

  return value.toLocaleString("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(durationMs: number | null) {
  if (durationMs == null) {
    return "Unknown";
  }

  return `${durationMs} ms`;
}

function formatRequestPayload(value: string | null) {
  if (!value) {
    return "Not captured";
  }

  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

function getStatusBadgeVariant(
  statusCode: number,
): "secondary" | "destructive" | "outline" {
  if (statusCode >= 400) {
    return "destructive";
  }

  if (statusCode >= 200 && statusCode < 300) {
    return "secondary";
  }

  return "outline";
}

function RouteComponent() {
  const [selectedTokenId, setSelectedTokenId] = useState("all");
  const logsRef = useRef<HTMLDivElement>(null);
  function filterLogs(id: string) {
    setSelectedTokenId(id);
    if (logsRef.current && logsRef.current.getBoundingClientRect().top < 0)
      logsRef.current.scrollIntoView({ block: "start" });
  }
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const {
    data: [expectedError, tokens],
    error: unexpectedError,
  } = useSuspenseQuery(integrationQueries.getIntegrationTokensOptions());

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    return (
      <ExpectedError>
        <ExpectedErrorTitle>Integrations unavailable</ExpectedErrorTitle>
        <ExpectedErrorMessage>{expectedError.message}</ExpectedErrorMessage>
      </ExpectedError>
    );
  }

  return (
    <div className="@container/integrations mx-auto max-w-[1840px]">
      <div className="mx-auto max-w-4xl space-y-6 @min-[1100px]/integrations:max-w-none">
        <PageHeader>
          <PageHeaderTitle>
            <span className="inline-flex items-center gap-2">Integrations</span>
          </PageHeaderTitle>
          <PageHeaderDescription>
            Create a token to let trusted automations and apps send transactions
            into your account.
          </PageHeaderDescription>
          <PageHeaderActions>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setHowItWorksOpen(true)}
            >
              <Info className="size-4" />
              <span className="max-md:sr-only">How it works</span>
            </Button>
            <CreateTokenDialog />
          </PageHeaderActions>
        </PageHeader>

        <div className="grid items-start gap-6 @min-[1100px]/integrations:grid-cols-[minmax(360px,35%)_minmax(0,1fr)] @min-[1100px]/integrations:gap-8">
          <TokenListCard
            tokens={tokens}
            selectedTokenId={selectedTokenId}
            onSelect={filterLogs}
          />
          <div className="min-w-0 scroll-mt-4" ref={logsRef}>
            <IntegrationLogsCard
              tokens={tokens}
              selectedTokenId={selectedTokenId}
              onSelect={filterLogs}
            />
          </div>
        </div>
      </div>
      <HowItWorksSheet open={howItWorksOpen} onOpenChange={setHowItWorksOpen} />
    </div>
  );
}

function HowItWorksSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [activeTab, setActiveTab] = useState<HowItWorksTab>("overview");
  const endpointUrl = useIntegrationEndpointUrl();

  useEffect(() => {
    if (!open) {
      setActiveTab("overview");
    }
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="data-[side=right]:w-[100vw] data-[side=right]:sm:w-[85vw] data-[side=right]:sm:max-w-[880px]"
      >
        <SheetHeader>
          <SheetTitle>How integrations work</SheetTitle>
          <SheetDescription>
            Learn how to connect trusted automations and apps to create
            transactions securely.
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-6">
          <div className="flex flex-wrap gap-2 border-b border-border/60 pb-4">
            <TabButton
              active={activeTab === "overview"}
              onClick={() => setActiveTab("overview")}
            >
              Overview
            </TabButton>
            <TabButton
              active={activeTab === "example"}
              onClick={() => setActiveTab("example")}
            >
              Example
            </TabButton>
            <TabButton
              active={activeTab === "api"}
              onClick={() => setActiveTab("api")}
            >
              API
            </TabButton>
          </div>

          <div className="mt-6 max-h-[calc(100vh-180px)] space-y-6 overflow-y-auto pr-1 pb-10">
            {activeTab === "overview" ? <OverviewTabContent /> : null}
            {activeTab === "example" ? <ExampleTabContent /> : null}
            {activeTab === "api" ? (
              <ApiTabContent endpointUrl={endpointUrl} />
            ) : null}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
        active
          ? "border-primary bg-primary/10 text-foreground"
          : "border-border bg-background text-muted-foreground hover:bg-muted/40 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function OverviewTabContent() {
  return (
    <div className="space-y-6">
      <InfoSection
        title="What this does"
        description="Integrations let other tools send transactions into Expense Tracker using a secure token you generate on this page."
      />

      <InfoSection
        title="How it works"
        description="Use this feature when you have a trusted app, script, or phone automation that can collect payment details and send them to Expense Tracker. For the exact endpoint, headers, and request body, see the API tab."
      >
        <StepList
          steps={[
            "Create a token on this page.",
            "Configure your automation or app to send a request to the integrations API using that token.",
            "Expense Tracker creates the transaction automatically and marks it for review.",
          ]}
        />
      </InfoSection>

      <InfoSection
        title="What happens after sending"
        description="A successful request creates a transaction in your account with the values you sent. Duplicate events can be detected so the same transaction is not created twice."
      />

      <InfoSection
        title="Tips and troubleshooting"
        description="If a request fails, start by checking the logs on this page. They show request details, response codes, and error messages that can help you verify your token, payload, and endpoint configuration."
      />
    </div>
  );
}

function ExampleTabContent() {
  return (
    <div className="space-y-6">
      <InfoSection
        title="Concrete example"
        description="You can create an iPhone automation that runs after a card tap. The automation can extract the merchant, amount, and timestamp from the payment notification, then send that data to Expense Tracker to automatically create a transaction. For the exact API path, headers, and body format, see the API tab."
      />

      <InfoSection title="Suggested setup">
        <StepList
          steps={[
            "Create an integration token on this page and save it in your automation.",
            "Create an iPhone automation that runs when an Apple Pay card tap is detected or when a payment notification is received.",
            "Extract values such as merchant, amount, and timestamp from the automation input.",
            "Send those values to Expense Tracker using the integrations endpoint and your token.",
            "Review the created transaction later to add products, tags, or other details.",
          ]}
        />
      </InfoSection>

      <InfoSection title="Values your automation can send">
        <KeyValueList
          items={[
            ["Merchant", "Saved as the transaction store name when provided."],
            ["Amount", "Used as the transaction amount."],
            ["Date or timestamp", "Used as the transaction date and time."],
            ["Optional note", "Can be sent as the description."],
          ]}
        />
      </InfoSection>
    </div>
  );
}

function ApiTabContent({ endpointUrl }: { endpointUrl: string }) {
  const [activeExampleTab, setActiveExampleTab] =
    useState<TokenExampleTab>("curl");

  return (
    <div className="space-y-6">
      <InfoSection title="Endpoint">
        <CodeBlock value={`POST ${integrationEndpointPath}`} />
      </InfoSection>

      <InfoSection
        title="Authentication"
        description="Every request must include a bearer token that you generate on this page. Tokens are shown only once when created, so store them safely."
      >
        <CodeBlock value={`Authorization: Bearer <your-token>`} />
      </InfoSection>

      <InfoSection title="Required fields">
        <KeyValueList
          items={[
            ["provider", "The integration source. Currently `apple_pay`."],
            [
              "eventId",
              "A unique identifier for the event so duplicates can be detected. If you do not have a natural event id, you can include a timestamp as part of the identifier.",
            ],
            ["amount", "A positive number for the transaction amount."],
            ["date", "An ISO datetime string including timezone offset."],
          ]}
        />
      </InfoSection>

      <InfoSection title="Optional fields">
        <KeyValueList
          items={[
            ["store", "Merchant or store name."],
            ["description", "Optional note or fallback description."],
          ]}
        />
      </InfoSection>

      <InfoSection title="JSON example">
        <CodeBlock value={integrationJsonExample} language="json" />
      </InfoSection>

      <InfoSection title="Examples">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-border/60">
            <TabButton
              active={activeExampleTab === "curl"}
              onClick={() => setActiveExampleTab("curl")}
            >
              curl
            </TabButton>
            <TabButton
              active={activeExampleTab === "javascript"}
              onClick={() => setActiveExampleTab("javascript")}
            >
              JS
            </TabButton>
            <TabButton
              active={activeExampleTab === "python"}
              onClick={() => setActiveExampleTab("python")}
            >
              Python
            </TabButton>
          </div>

          {activeExampleTab === "curl" ? (
            <CodeBlock
              value={getCurlExample("<your-token>", endpointUrl)}
              language="bash"
              copyable
            />
          ) : null}

          {activeExampleTab === "javascript" ? (
            <CodeBlock
              value={getJsExample("<your-token>", endpointUrl)}
              language="javascript"
              copyable
            />
          ) : null}

          {activeExampleTab === "python" ? (
            <CodeBlock
              value={getPythonExample("<your-token>", endpointUrl)}
              language="python"
              copyable
            />
          ) : null}
        </div>
      </InfoSection>
    </div>
  );
}

function InfoSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function StepList({ steps }: { steps: string[] }) {
  return (
    <ol className="space-y-2">
      {steps.map((step, index) => (
        <li
          key={step}
          className="flex gap-3 rounded-lg border border-border/50 bg-muted/20 p-3"
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            {index + 1}
          </span>
          <span className="text-sm text-foreground">{step}</span>
        </li>
      ))}
    </ol>
  );
}

function KeyValueList({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div
          key={label}
          className="rounded-lg border border-border/50 bg-muted/20 p-3"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-sm text-foreground">{value}</p>
        </div>
      ))}
    </div>
  );
}

function CodeBlock({
  value,
  language,
  copyable = false,
}: {
  value: string;
  language?: string;
  copyable?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setCopied(false);
    }, 2000);

    return () => window.clearTimeout(timeout);
  }, [copied]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {}
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border/60 bg-muted/20">
      <div className="flex items-center justify-between border-b border-border/50 px-3 py-2">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {language ?? "text"}
        </span>
        {copyable ? (
          <Button type="button" variant="ghost" size="sm" onClick={handleCopy}>
            {copied ? (
              <Check className="size-4" />
            ) : (
              <Copy className="size-4" />
            )}
            {copied ? "Copied" : "Copy"}
          </Button>
        ) : null}
      </div>
      <pre className="overflow-x-auto p-3 text-xs whitespace-pre-wrap break-words font-mono text-foreground">
        {value}
      </pre>
    </div>
  );
}

function CreateTokenDialog() {
  const [open, setOpen] = useState(false);
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [tokenCopied, setTokenCopied] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const createToken = integrationMutations.createIntegrationToken();
  const {
    register,
    watch,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateIntegrationTokenDTO>({
    mode: "onBlur",
    resolver: zodResolver(createIntegrationTokenSchema),
    defaultValues: { name: "" },
  });

  const onSubmit = handleSubmit((data) => {
    setSubmitError(null);
    createToken.mutate(data, {
      onError: () =>
        setSubmitError(
          "Could not create token. Check your connection and try again.",
        ),
      onSuccess: ([error, result]) => {
        if (error) {
          const reason = error.reason;
          const message =
            reason === "INTEGRATION_TOKEN_LIMIT_REACHED"
              ? "You already have 10 active tokens. Revoke one before creating another."
              : "Failed to create token. Please try again.";
          setSubmitError(message);
          return;
        }

        setRevealedToken(result.token);
        setExamplesOpen(false);
        setTokenCopied(false);
        reset({ name: "" });
        toast.success("Token created. Copy it now - it is shown only once.");
      },
    });
  });

  useEffect(() => {
    if (!tokenCopied) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setTokenCopied(false);
    }, 2000);

    return () => window.clearTimeout(timeout);
  }, [tokenCopied]);

  async function handleCopyToken() {
    if (!revealedToken) {
      return;
    }

    try {
      await navigator.clipboard.writeText(revealedToken);
      setTokenCopied(true);
    } catch {
      toast.error("Copy failed. Select the token and copy it manually.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && (createToken.isPending || examplesOpen)) return;
        if (!next) {
          setRevealedToken(null);
          setTokenCopied(false);
          setSubmitError(null);
          reset();
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus />
          <span className="max-md:sr-only">New token</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        className={revealedToken ? "sm:max-w-lg" : "sm:max-w-sm"}
        showCloseButton={!createToken.isPending}
        onInteractOutside={(event) => {
          if (revealedToken) event.preventDefault();
        }}
      >
        <FormDialog
          title={revealedToken ? "API token created" : "New API token"}
          description={
            revealedToken
              ? "Save your token before closing this window."
              : "Give this token a name so you can recognize its requests."
          }
        >
          {!revealedToken && (
            <form className="flex flex-col gap-4" onSubmit={onSubmit}>
              <FormField>
                <FormFieldLabel required htmlFor="integration-token-name">
                  Token name
                </FormFieldLabel>
                <Input
                  id="integration-token-name"
                  placeholder="Apple Pay iPhone"
                  aria-invalid={!!errors.name}
                  {...register("name")}
                />
                <FormFieldError>{errors.name?.message}</FormFieldError>
              </FormField>
              <DialogFooter>
                <FormActions
                  pending={createToken.isPending}
                  error={submitError}
                  disabled={!watch("name").trim()}
                  onCancel={() => {
                    reset();
                    setSubmitError(null);
                    setOpen(false);
                  }}
                >
                  Create token
                </FormActions>
              </DialogFooter>
            </form>
          )}
        </FormDialog>
        {revealedToken ? (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Token ready
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Copy and store it now. You will not be able to see it again.
                </p>
              </div>
              <Badge variant="outline" className="shrink-0">
                Shown once
              </Badge>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Input
                readOnly
                value={revealedToken}
                className="bg-background font-mono text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleCopyToken}
              >
                {tokenCopied ? (
                  <Check className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )}
                {tokenCopied ? "Copied" : "Copy token"}
              </Button>
            </div>
            <div className="mt-3">
              <p className="text-xs text-muted-foreground">
                Keep this token safe. You will use it in the authorization step
                below.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setExamplesOpen(true)}
                >
                  <TerminalSquare className="size-4" />
                  View code examples
                </Button>
              </div>
            </div>
          </div>
        ) : null}
        {revealedToken && (
          <DialogFooter>
            <Button
              onClick={() => {
                setOpen(false);
                setRevealedToken(null);
                setTokenCopied(false);
              }}
            >
              Done
            </Button>
          </DialogFooter>
        )}
        <TokenExamplesSheet
          open={examplesOpen}
          onOpenChange={setExamplesOpen}
          token={revealedToken}
        />
      </DialogContent>
    </Dialog>
  );
}

function TokenExamplesSheet({
  open,
  onOpenChange,
  token,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string | null;
}) {
  const [activeTab, setActiveTab] = useState<TokenExampleTab>("curl");
  const endpointUrl = useIntegrationEndpointUrl();

  useEffect(() => {
    if (!open) {
      setActiveTab("curl");
    }
  }, [open]);

  if (!token) {
    return null;
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="p-0 data-[side=right]:w-[100vw] data-[side=right]:sm:w-[85vw] data-[side=right]:sm:max-w-[880px]"
      >
        <SheetHeader className="pr-12">
          <SheetTitle>Use this token</SheetTitle>
          <SheetDescription>
            These examples are ready to test with the token you just created.
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-6">
          <div className="flex flex-wrap gap-2 border-b border-border/60 pb-4">
            <TabButton
              active={activeTab === "curl"}
              onClick={() => setActiveTab("curl")}
            >
              curl
            </TabButton>
            <TabButton
              active={activeTab === "javascript"}
              onClick={() => setActiveTab("javascript")}
            >
              JS
            </TabButton>
            <TabButton
              active={activeTab === "python"}
              onClick={() => setActiveTab("python")}
            >
              Python
            </TabButton>
          </div>

          <div className="mt-6 flex-1 overflow-y-auto pr-1">
            {activeTab === "curl" ? (
              <InfoSection
                title="curl example"
                description="Use this to quickly test the integrations endpoint from your terminal."
              >
                <CodeBlock
                  value={getCurlExample(token, endpointUrl)}
                  language="bash"
                  copyable
                />
              </InfoSection>
            ) : null}

            {activeTab === "javascript" ? (
              <InfoSection
                title="JavaScript example"
                description="Use this in a script, automation step, or app that can call fetch."
              >
                <CodeBlock
                  value={getJsExample(token, endpointUrl)}
                  language="javascript"
                  copyable
                />
              </InfoSection>
            ) : null}

            {activeTab === "python" ? (
              <InfoSection
                title="Python example"
                description="Use this from a script or backend job with the requests library."
              >
                <CodeBlock
                  value={getPythonExample(token, endpointUrl)}
                  language="python"
                  copyable
                />
              </InfoSection>
            ) : null}
          </div>
        </div>

        <SheetFooter className="border-t bg-muted/30">
          <SheetClose asChild>
            <Button variant="outline">Close</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function TokenListCard({
  tokens,
  selectedTokenId,
  onSelect,
}: {
  tokens: IntegrationTokenMetadata[];
  selectedTokenId: string;
  onSelect: (id: string) => void;
}) {
  const [revoking, setRevoking] = useState<IntegrationTokenMetadata | null>(
    null,
  );
  const revokeToken = integrationMutations.revokeIntegrationToken();
  const [selectedToken, setSelectedToken] =
    useState<IntegrationTokenMetadata | null>(null);
  const activeTokens = useMemo(
    () => tokens.filter((token) => !token.revokedAt),
    [tokens],
  );
  const revokedTokens = useMemo(
    () => tokens.filter((token) => token.revokedAt),
    [tokens],
  );

  function handleRevoke(tokenId: string) {
    revokeToken.mutate(
      { tokenId },
      {
        onSuccess: ([error]) => {
          if (error) {
            toast.error(error.message);
            return;
          }

          setRevoking(null);
          toast.success("Token revoked");
        },
      },
    );
  }

  return (
    <>
      <Card className="min-w-0 @min-[1100px]/integrations:sticky @min-[1100px]/integrations:top-4 @min-[1100px]/integrations:max-h-[calc(100dvh-2rem)]">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Tokens{" "}
            <Badge variant="secondary">{activeTokens.length}/10 active</Badge>
          </CardTitle>
        </CardHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          <button
            type="button"
            aria-pressed={selectedTokenId === "all"}
            onClick={() => onSelect("all")}
            className="hidden @min-[1100px]/integrations:flex w-full items-center gap-3 border-y px-4 py-3 text-sm font-medium hover:bg-muted/50 aria-pressed:bg-primary/10 aria-pressed:shadow-[inset_3px_0_var(--primary)]"
          >
            <History className="size-4" />
            All tokens
          </button>
          {activeTokens.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">
              No active tokens. Choose New token to connect an automation.
            </p>
          )}
          {activeTokens.map((token) => (
            <TokenRow
              key={token.id}
              token={token}
              selected={selectedTokenId === token.id}
              onSelect={onSelect}
              onDetails={setSelectedToken}
              onRevoke={setRevoking}
            />
          ))}
          {revokedTokens.length > 0 && (
            <details
              className="group"
              open={revokedTokens.some((token) => token.id === selectedTokenId)}
            >
              <summary className="flex cursor-pointer items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground">
                <span>Revoked ({revokedTokens.length})</span>
                <ChevronDown className="size-4 group-open:rotate-180" />
              </summary>
              {revokedTokens.map((token) => (
                <TokenRow
                  key={token.id}
                  token={token}
                  selected={selectedTokenId === token.id}
                  onSelect={onSelect}
                  onDetails={setSelectedToken}
                  onRevoke={setRevoking}
                />
              ))}
            </details>
          )}
        </div>
      </Card>
      <AlertDialog
        open={!!revoking}
        onOpenChange={(open) => {
          if (!open && !revokeToken.isPending) setRevoking(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke {revoking?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Automations using this token will stop working. This cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeToken.isPending}>
              Keep token
            </AlertDialogCancel>
            <LoaderButton
              variant="destructive"
              isLoading={revokeToken.isPending}
              disabled={revokeToken.isPending}
              onClick={() => revoking && handleRevoke(revoking.id)}
            >
              Revoke token
            </LoaderButton>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <TokenDetailsSheet
        token={selectedToken}
        open={selectedToken !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedToken(null);
          }
        }}
      />
    </>
  );
}

function TokenRow({
  token,
  selected,
  onSelect,
  onDetails,
  onRevoke,
}: {
  token: IntegrationTokenMetadata;
  selected: boolean;
  onSelect: (id: string) => void;
  onDetails: (token: IntegrationTokenMetadata) => void;
  onRevoke: (token: IntegrationTokenMetadata) => void;
}) {
  return (
    <div className="flex items-center border-b pr-2 last:border-b-0 hover:bg-muted/50 has-[button[aria-pressed=true]]:bg-primary/10 has-[button[aria-pressed=true]]:shadow-[inset_3px_0_var(--primary)]">
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => onSelect(token.id)}
        className="min-w-0 flex-1 px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{token.name}</span>
          {token.revokedAt ? (
            <Badge variant="outline">
              <ShieldX />
              Revoked
            </Badge>
          ) : (
            <Badge variant="secondary">
              <ShieldCheck />
              Active
            </Badge>
          )}
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">
          <span className="font-mono">{token.tokenPrefix}</span> ·{" "}
          {token.lastUsedAt
            ? `Last used ${formatDateTime(token.lastUsedAt)}`
            : "Never used"}
        </span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Actions for ${token.name}`}
          >
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-max whitespace-nowrap">
          <DropdownMenuItem onSelect={() => onDetails(token)}>
            <Info />
            Token details
          </DropdownMenuItem>
          {!token.revokedAt && (
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => onRevoke(token)}
            >
              <Trash2 />
              Revoke token
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function TokenDetailsSheet({
  token,
  open,
  onOpenChange,
}: {
  token: IntegrationTokenMetadata | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="data-[side=right]:w-[90vw] data-[side=right]:sm:w-[85vw] data-[side=right]:sm:max-w-[800px]"
      >
        <SheetHeader>
          <SheetTitle>Token details</SheetTitle>
          <SheetDescription>
            Token metadata and lifecycle information.
          </SheetDescription>
        </SheetHeader>

        {token ? (
          <div className="flex-1 space-y-6 overflow-y-auto px-4 pb-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <LogDetailItem label="Name" value={token.name} />
              <LogDetailItem
                label="Status"
                value={token.revokedAt ? "Revoked" : "Active"}
              />
              <LogDetailItem label="Prefix" value={token.tokenPrefix} />
              <LogDetailItem
                label="Created at"
                value={formatDateTime(token.createdAt)}
              />
              <LogDetailItem
                label="Updated at"
                value={formatDateTime(token.updatedAt)}
              />
              <LogDetailItem
                label="Last used"
                value={formatDateTime(token.lastUsedAt)}
              />
              <LogDetailItem
                label="Revoked at"
                value={formatDateTime(token.revokedAt)}
              />
              <LogDetailItem label="Token id" value={token.id} />
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function IntegrationLogsCard({
  tokens,
  selectedTokenId,
  onSelect,
}: {
  tokens: IntegrationTokenMetadata[];
  selectedTokenId: string;
  onSelect: (id: string) => void;
}) {
  const [selectedLog, setSelectedLog] =
    useState<IntegrationRequestLogListItem | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const selectedFilterTokenId =
    selectedTokenId === "all" ? null : selectedTokenId;

  const {
    data,
    error: logsError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isPending,
  } = useInfiniteQuery(
    integrationQueries.getIntegrationRequestLogsOptions(selectedFilterTokenId),
  );

  const [expectedLogsError, logsPage] = useMemo(() => {
    if (!data) {
      return [null, null] as const;
    }

    const firstExpectedError = data.pages
      .map(([pageError]) => pageError)
      .find(Boolean);

    if (firstExpectedError) {
      return [firstExpectedError, null] as const;
    }

    return [
      null,
      data.pages
        .map(([, page]) => page)
        .filter(
          (page): page is NonNullable<(typeof data.pages)[number][1]> =>
            page !== null,
        ),
    ] as const;
  }, [data]);

  const logs = useMemo(
    () => logsPage?.flatMap((page) => page.logs) ?? [],
    [logsPage],
  );

  useEffect(() => {
    if (!selectedLog) {
      return;
    }

    const selectedStillVisible = logs.some((log) => log.id === selectedLog.id);
    if (!selectedStillVisible) {
      setSelectedLog(null);
    }
  }, [logs, selectedLog]);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasNextPage || isFetchingNextPage || expectedLogsError) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry?.isIntersecting) {
          fetchNextPage();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(target);

    return () => observer.disconnect();
  }, [
    expectedLogsError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    logs.length,
  ]);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="size-4" />
            Integration logs
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Recent integration requests with request and response details.
          </p>
          <div className="mt-3 min-w-0 space-y-1.5 @min-[1100px]/integrations:hidden">
            <Label htmlFor="integration-log-token-filter" className="text-xs">
              Filter by token
            </Label>
            <Select value={selectedTokenId} onValueChange={onSelect}>
              <SelectTrigger
                id="integration-log-token-filter"
                className="w-full"
              >
                <SelectValue placeholder="All tokens" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All tokens</SelectItem>
                {tokens.map((token) => (
                  <SelectItem key={token.id} value={token.id}>
                    {token.name} ({token.tokenPrefix})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {logsError ? (
            <UnexpectedError />
          ) : expectedLogsError ? (
            <div className="rounded-lg border border-dashed border-border/60 bg-muted/20 px-4 py-6 text-center">
              <p className="text-sm font-medium text-foreground">
                Unable to load logs
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {expectedLogsError.message}
              </p>
            </div>
          ) : isPending ? (
            <SkeletonList rows={5} />
          ) : logs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/60 bg-muted/20 px-4 py-6 text-center">
              <p className="text-sm font-medium text-foreground">
                No logs found
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {selectedFilterTokenId
                  ? "No requests have been logged for the selected token yet."
                  : "Integration requests will appear here once imports start coming in."}
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
              {logs.map((log, index) => {
                const day = log.createdAt.toDateString();
                const startsDay =
                  index === 0 ||
                  logs[index - 1].createdAt.toDateString() !== day;
                return (
                  <Fragment key={log.id}>
                    {startsDay && (
                      <h3 className="border-b bg-muted/50 px-4 py-2 text-xs font-medium text-muted-foreground">
                        {log.createdAt.toLocaleDateString("en-GB", {
                          weekday: "long",
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </h3>
                    )}
                    <IntegrationLogRow
                      log={log}
                      isLast={index === logs.length - 1}
                      onClick={() => setSelectedLog(log)}
                    />
                  </Fragment>
                );
              })}
            </div>
          )}

          <div
            ref={loadMoreRef}
            className="flex min-h-10 items-center justify-center"
          >
            {isFetchingNextPage ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" />
                Loading more logs...
              </div>
            ) : logs.length > 0 && !hasNextPage ? (
              <p className="text-sm text-muted-foreground">
                You have reached the end of the log history.
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <IntegrationLogDetailsSheet
        log={selectedLog}
        open={selectedLog !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedLog(null);
          }
        }}
      />
    </>
  );
}

function IntegrationLogRow({
  log,
  isLast,
  onClick,
}: {
  log: IntegrationRequestLogListItem;
  isLast: boolean;
  onClick: () => void;
}) {
  const tokenLabel = log.tokenName
    ? `${log.tokenName} (${log.tokenPrefix ?? log.requestTokenPrefix ?? "unknown"})`
    : log.requestTokenPrefix
      ? `Unknown token (${log.requestTokenPrefix})`
      : "Unknown token";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30 sm:gap-4 ${isLast ? "" : "border-b border-border/40"}`}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-foreground">{tokenLabel}</p>
          {log.provider ? (
            <Badge variant="outline" className="hidden sm:inline-flex">
              {log.provider}
            </Badge>
          ) : null}
          {log.duplicate ? <Badge variant="outline">Duplicate</Badge> : null}
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          {log.createdAt.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
          })}{" "}
          · {log.requestMethod}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1 sm:gap-2">
        <Badge variant={getStatusBadgeVariant(log.responseStatus)}>
          {log.responseStatus}
        </Badge>
        <p className="hidden text-xs text-muted-foreground sm:block">
          {formatDuration(log.durationMs)}
        </p>
      </div>
    </button>
  );
}

function IntegrationLogDetailsSheet({
  log,
  open,
  onOpenChange,
}: {
  log: IntegrationRequestLogListItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="data-[side=right]:w-[90vw] data-[side=right]:sm:w-[85vw] data-[side=right]:sm:max-w-[800px]"
      >
        <SheetHeader>
          <SheetTitle>Integration request details</SheetTitle>
          <SheetDescription>
            Detailed request and response metadata for this integration log
            entry.
          </SheetDescription>
        </SheetHeader>

        {log ? (
          <div className="flex-1 space-y-6 overflow-y-auto px-4 pb-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <LogDetailItem
                label="Timestamp"
                value={formatDateTime(log.createdAt)}
              />
              <LogDetailItem
                label="Status code"
                value={String(log.responseStatus)}
              />
              <LogDetailItem
                label="Token"
                value={log.tokenName ?? "Unknown token"}
              />
              <LogDetailItem
                label="Token prefix"
                value={log.tokenPrefix ?? log.requestTokenPrefix ?? "Unknown"}
              />
              <LogDetailItem label="Method" value={log.requestMethod} />
              <LogDetailItem label="Path" value={log.requestPath} />
              <LogDetailItem
                label="Provider"
                value={log.provider ?? "Unknown"}
              />
              <LogDetailItem
                label="Duration"
                value={formatDuration(log.durationMs)}
              />
              <LogDetailItem
                label="Duplicate"
                value={log.duplicate ? "Yes" : "No"}
              />
              <LogDetailItem
                label="Event id"
                value={log.eventId ?? "Not provided"}
              />
              <LogDetailItem
                label="Transaction id"
                value={log.transactionId ?? "Not created"}
              />
              <LogDetailItem
                label="Error reason"
                value={log.errorReason ?? "None"}
              />
              <LogDetailItem
                label="User agent"
                value={log.userAgent ?? "Unknown"}
              />
              <LogDetailItem
                label="IP address"
                value={log.ipAddress ?? "Unknown"}
              />
            </div>

            <Separator />

            <LogDetailBlock
              label="Response message"
              value={log.responseMessage}
            />
            <LogDetailBlock
              label="Request body"
              value={formatRequestPayload(log.requestBody)}
              mono
            />
            <LogDetailBlock
              label="Response body"
              value={formatRequestPayload(log.responseBody)}
              mono
            />
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function LogDetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/50 bg-muted/20 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 break-words text-sm text-foreground">{value}</p>
    </div>
  );
}

function LogDetailBlock({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <pre
        className={`overflow-x-auto rounded-lg border border-border/50 bg-muted/20 p-3 text-sm whitespace-pre-wrap break-words ${mono ? "font-mono text-xs" : ""}`}
      >
        {value}
      </pre>
    </div>
  );
}
