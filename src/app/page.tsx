import type { CSSProperties } from "react";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

type PageProps = {
  searchParams?: Promise<SearchParams>;
};

const statuses = {
  OPEN: "Open",
  RESERVED: "Reserved",
  INVOICE_CREATED: "Invoice created",
  PAID: "Paid",
  CANCELLED: "Cancelled",
};

export default async function Home({ searchParams }: PageProps) {
  const params = (await searchParams) ?? {};
  const mode = getParam(params, "view") === "top" ? "top" : "recent";
  const order = getParam(params, "order") === "asc" ? "asc" : "desc";
  const minimumBounty = parseMinimumBounty(getParam(params, "min"));

  const bounties = await prisma.bounty.findMany({
    where: {
      status: {
        not: "CANCELLED",
      },
      ...(minimumBounty > 0 ? { amount: { gte: minimumBounty } } : {}),
    },
    include: {
      repository: true,
    },
    orderBy:
      mode === "top"
        ? [{ amount: order }, { updatedAt: "desc" }]
        : [{ updatedAt: order }, { createdAt: order }],
    take: 100,
  });

  const totalValue = bounties.reduce(
    (sum, bounty) => sum + Number(bounty.amount),
    0,
  );

  return (
    <main style={styles.page}>
      <section style={styles.hero}>
        <div style={styles.topBar}>
          <a href="https://pvium.com" target="_blank" rel="noreferrer">
            <img
              src="/assets/logo-512v2.PNG"
              alt="Pvium logo"
              style={styles.logo}
            />
          </a>
          <nav style={styles.navLinks} aria-label="Primary">
            <a href="/deploy" style={styles.navLink}>
              Deploy
            </a>
            <a
              href="https://github.com/apps/pvium-bounty-app"
              target="_blank"
              rel="noreferrer"
              style={styles.navButton}
            >
              Install GitHub App
            </a>
          </nav>
        </div>

        <p style={styles.eyebrow}>Pvium bounty discovery</p>
        <h1 style={styles.title}>Browse payable GitHub issues in one place.</h1>
        <p style={styles.lede}>
          Find registered Pvium bounties across connected repositories, switch
          between recent activity and highest payouts, and jump straight to the
          source issue on GitHub.
        </p>

        <div style={styles.statsGrid}>
          <Stat label="Visible issues" value={String(bounties.length)} />
          <Stat label="Visible value" value={`${formatAmount(totalValue)} USDC`} />
          <Stat
            label="Minimum filter"
            value={minimumBounty > 0 ? `${minimumBounty} USDC` : "Any"}
          />
        </div>
      </section>

      <section style={styles.controlsPanel} aria-label="Issue filters">
        <div style={styles.tabRow}>
          <ViewLink
            active={mode === "recent"}
            href={buildHref({ view: "recent", order, min: minimumBounty })}
          >
            Recent Issues
          </ViewLink>
          <ViewLink
            active={mode === "top"}
            href={buildHref({ view: "top", order, min: minimumBounty })}
          >
            Top Issues
          </ViewLink>
        </div>

        <form style={styles.filterForm}>
          <input type="hidden" name="view" value={mode} />
          <label style={styles.fieldLabel}>
            Minimum bounty
            <input
              name="min"
              type="number"
              min="0"
              step="1"
              defaultValue={minimumBounty || ""}
              placeholder="0"
              style={styles.input}
            />
          </label>
          <label style={styles.fieldLabel}>
            Sort order
            <select name="order" defaultValue={order} style={styles.select}>
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </label>
          <button type="submit" style={styles.applyButton}>
            Apply
          </button>
        </form>
      </section>

      <section style={styles.issueList} aria-label="Issues">
        {bounties.length ? (
          bounties.map((bounty) => {
            const repoName = `${bounty.repository.owner}/${bounty.repository.repo}`;
            const issueUrl =
              bounty.issueUrl ??
              `https://github.com/${repoName}/issues/${bounty.issueNumber}`;
            const issueTitle =
              bounty.issueTitle ?? `GitHub issue #${bounty.issueNumber}`;
            const issueExcerpt =
              bounty.issueExcerpt ??
              `Registered from label ${bounty.labelName}. Open the source issue on GitHub for full details.`;
            const statusLabel =
              statuses[bounty.status as keyof typeof statuses] ?? bounty.status;
            const issueState = bounty.issueState
              ? `GitHub ${bounty.issueState}`
              : "GitHub issue";
            const createdAt = bounty.issueCreatedAt ?? bounty.createdAt;
            const updatedAt = bounty.issueUpdatedAt ?? bounty.updatedAt;

            return (
              <a
                key={bounty.id}
                href={issueUrl}
                target="_blank"
                rel="noreferrer"
                style={styles.issueCard}
              >
                <div style={styles.cardHeader}>
                  <div>
                    <p style={styles.repoName}>{repoName}</p>
                    <h2 style={styles.issueTitle}>{issueTitle}</h2>
                  </div>
                  <span style={styles.amount}>
                    {formatAmount(Number(bounty.amount))} {bounty.currency}
                  </span>
                </div>
                <p style={styles.description}>{issueExcerpt}</p>
                <div style={styles.metaRow}>
                  <span style={styles.statusPill}>{statusLabel}</span>
                  <span style={styles.statusPill}>{issueState}</span>
                  <span>Created {formatDate(createdAt)}</span>
                  <span>Updated {formatDate(updatedAt)}</span>
                </div>
              </a>
            );
          })
        ) : (
          <div style={styles.emptyState}>
            <h2 style={styles.emptyTitle}>No matching bounties yet</h2>
            <p style={styles.emptyText}>
              Install the GitHub App on repositories and label issues with
              pvium bounty labels to populate this discovery feed.
            </p>
            <a href="/deploy" style={styles.emptyLink}>
              View deployment guide
            </a>
          </div>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.stat}>
      <span style={styles.statValue}>{value}</span>
      <span style={styles.statLabel}>{label}</span>
    </div>
  );
}

function ViewLink({
  active,
  href,
  children,
}: {
  active: boolean;
  href: string;
  children: string;
}) {
  return (
    <a href={href} style={active ? styles.activeTab : styles.tab}>
      {children}
    </a>
  );
}

function getParam(params: SearchParams, key: string) {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

function parseMinimumBounty(value: string | undefined) {
  if (!value) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function buildHref(params: {
  view: "recent" | "top";
  order: "asc" | "desc";
  min: number;
}) {
  const query = new URLSearchParams({
    view: params.view,
    order: params.order,
  });

  if (params.min > 0) {
    query.set("min", String(params.min));
  }

  return `/?${query.toString()}`;
}

function formatAmount(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 6,
  }).format(value);
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(value);
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    margin: 0,
    background: "#f7f9fb",
    color: "#172033",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  hero: {
    padding: "32px clamp(20px, 5vw, 72px) 40px",
    background: "#ffffff",
    borderBottom: "1px solid #dfe7ef",
  },
  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    marginBottom: 48,
  },
  logo: {
    width: 44,
    height: 44,
    objectFit: "contain",
  },
  navLinks: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  navLink: {
    color: "#40506a",
    textDecoration: "none",
    fontSize: 14,
    fontWeight: 600,
  },
  navButton: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 38,
    padding: "0 14px",
    borderRadius: 6,
    background: "#172033",
    color: "#ffffff",
    textDecoration: "none",
    fontSize: 14,
    fontWeight: 700,
  },
  eyebrow: {
    margin: "0 0 10px",
    color: "#0e7a5f",
    fontSize: 13,
    fontWeight: 800,
    textTransform: "uppercase",
  },
  title: {
    maxWidth: 760,
    margin: 0,
    fontSize: "clamp(36px, 7vw, 68px)",
    lineHeight: 1,
    letterSpacing: 0,
  },
  lede: {
    maxWidth: 720,
    margin: "20px 0 0",
    color: "#4e5d73",
    fontSize: 18,
    lineHeight: 1.65,
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 14,
    marginTop: 32,
    maxWidth: 760,
  },
  stat: {
    display: "grid",
    gap: 4,
    padding: 16,
    border: "1px solid #dfe7ef",
    borderRadius: 8,
    background: "#f9fbfd",
  },
  statValue: {
    fontSize: 22,
    fontWeight: 800,
  },
  statLabel: {
    color: "#64748b",
    fontSize: 13,
  },
  controlsPanel: {
    display: "flex",
    alignItems: "end",
    justifyContent: "space-between",
    gap: 20,
    padding: "22px clamp(20px, 5vw, 72px)",
    borderBottom: "1px solid #dfe7ef",
    background: "#eef4f8",
    flexWrap: "wrap",
  },
  tabRow: {
    display: "flex",
    gap: 8,
  },
  tab: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 38,
    padding: "0 14px",
    border: "1px solid #ccd8e4",
    borderRadius: 6,
    color: "#40506a",
    background: "#ffffff",
    textDecoration: "none",
    fontSize: 14,
    fontWeight: 700,
  },
  activeTab: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 38,
    padding: "0 14px",
    border: "1px solid #172033",
    borderRadius: 6,
    color: "#ffffff",
    background: "#172033",
    textDecoration: "none",
    fontSize: 14,
    fontWeight: 700,
  },
  filterForm: {
    display: "flex",
    alignItems: "end",
    gap: 12,
    flexWrap: "wrap",
  },
  fieldLabel: {
    display: "grid",
    gap: 6,
    color: "#526178",
    fontSize: 12,
    fontWeight: 800,
    textTransform: "uppercase",
  },
  input: {
    width: 160,
    height: 38,
    padding: "0 10px",
    border: "1px solid #ccd8e4",
    borderRadius: 6,
    background: "#ffffff",
    color: "#172033",
    fontSize: 14,
  },
  select: {
    width: 150,
    height: 40,
    padding: "0 10px",
    border: "1px solid #ccd8e4",
    borderRadius: 6,
    background: "#ffffff",
    color: "#172033",
    fontSize: 14,
  },
  applyButton: {
    height: 40,
    padding: "0 16px",
    border: 0,
    borderRadius: 6,
    background: "#0e7a5f",
    color: "#ffffff",
    fontSize: 14,
    fontWeight: 800,
    cursor: "pointer",
  },
  issueList: {
    display: "grid",
    gap: 14,
    padding: "28px clamp(20px, 5vw, 72px) 56px",
  },
  issueCard: {
    display: "grid",
    gap: 12,
    padding: 20,
    border: "1px solid #dfe7ef",
    borderRadius: 8,
    background: "#ffffff",
    color: "inherit",
    textDecoration: "none",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    alignItems: "flex-start",
  },
  repoName: {
    margin: "0 0 6px",
    color: "#0e7a5f",
    fontSize: 13,
    fontWeight: 800,
  },
  issueTitle: {
    margin: 0,
    fontSize: 22,
    lineHeight: 1.2,
    letterSpacing: 0,
  },
  amount: {
    flexShrink: 0,
    display: "inline-flex",
    alignItems: "center",
    minHeight: 34,
    padding: "0 12px",
    borderRadius: 6,
    background: "#e6f6ef",
    color: "#0e7a5f",
    fontSize: 14,
    fontWeight: 900,
  },
  description: {
    margin: 0,
    color: "#526178",
    fontSize: 15,
    lineHeight: 1.55,
  },
  metaRow: {
    display: "flex",
    gap: 10,
    alignItems: "center",
    flexWrap: "wrap",
    color: "#697891",
    fontSize: 13,
  },
  statusPill: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 24,
    padding: "0 8px",
    borderRadius: 6,
    background: "#edf2f7",
    color: "#26364d",
    fontWeight: 800,
  },
  emptyState: {
    display: "grid",
    gap: 12,
    maxWidth: 560,
    padding: 28,
    border: "1px solid #dfe7ef",
    borderRadius: 8,
    background: "#ffffff",
  },
  emptyTitle: {
    margin: 0,
    fontSize: 24,
  },
  emptyText: {
    margin: 0,
    color: "#526178",
    lineHeight: 1.6,
  },
  emptyLink: {
    color: "#0e7a5f",
    fontWeight: 800,
    textDecoration: "none",
  },
};
