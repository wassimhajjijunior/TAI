"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { useApi } from "@/hooks/use-api";
import { useTenders } from "@/hooks/use-tender";
import { getMessagingTopology, getSystemHealth } from "@/lib/api/system";
import { formatDateTime, getStatusLabel, getStatusVariant } from "@/lib/utils";

export default function ActivityPage() {
  const { data: health, loading: healthLoading, error: healthError } = useApi(getSystemHealth, []);
  const { data: topology } = useApi(getMessagingTopology, []);
  const { tenders, loading: tendersLoading } = useTenders();

  const getServiceStatusVariant = (status: string) => {
    return status === "up" ? "success" : "error";
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold font-headline tracking-tight text-[#131B2E]">
          System Status
        </h1>
        <p className="text-[#434655] mt-1">Monitor system health and pipeline activity</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {healthLoading && <Spinner />}
        {healthError && (
          <p className="text-sm text-[#BA1A1A] md:col-span-4">API unreachable: {healthError.message}</p>
        )}
        {health ? (
          <>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <div className={`w-3 h-3 rounded-full ${health.status === "healthy" ? "bg-[#007D55]" : health.status === "degraded" ? "bg-[#B45309]" : "bg-[#BA1A1A]"}`} />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686]">Overall Status</p>
                    <p className="text-lg font-bold text-[#131B2E] capitalize">{health.status}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <div className={`w-3 h-3 rounded-full ${health.services.database.status === "up" ? "bg-[#007D55]" : "bg-[#BA1A1A]"}`} />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686]">Database</p>
                    <p className="text-lg font-bold text-[#131B2E] capitalize">{health.services.database.status}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <div className={`w-3 h-3 rounded-full ${health.services.rabbitmq.status === "up" ? "bg-[#007D55]" : "bg-[#BA1A1A]"}`} />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686]">RabbitMQ</p>
                    <p className="text-lg font-bold text-[#131B2E] capitalize">{health.services.rabbitmq.status}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <div className={`w-3 h-3 rounded-full ${health.services.redis.status === "up" ? "bg-[#007D55]" : "bg-[#BA1A1A]"}`} />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686]">Redis</p>
                    <p className="text-lg font-bold text-[#131B2E] capitalize">{health.services.redis.status}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>

      {topology && (
        <Card>
          <CardContent className="p-6">
            <h2 className="font-headline text-lg font-bold text-[#131B2E] mb-4">Message Queue Topology</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-semibold text-[#434655] mb-3">Queues</h3>
                <div className="space-y-2">
                  {topology.queues.map((queue) => (
                    <div key={queue.name} className="flex items-center justify-between p-3 bg-[#F2F3FF] rounded-lg">
                      <span className="text-sm font-mono text-[#131B2E]">{queue.name}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#434655] mb-3">Exchanges</h3>
                <div className="space-y-2">
                  {topology.exchanges.map((exchange) => (
                    <div key={exchange.name} className="flex items-center justify-between p-3 bg-[#F2F3FF] rounded-lg">
                      <span className="text-sm font-mono text-[#131B2E]">{exchange.name}</span>
                      <Badge variant="default">{exchange.type}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <div className="p-6 border-b border-[#C3C6D7]/20">
          <h2 className="font-headline text-lg font-bold text-[#131B2E]">Recent Activity</h2>
        </div>
        <div className="divide-y divide-[#C3C6D7]/20">
          {tendersLoading ? (
            <div className="p-6 flex justify-center">
              <Spinner />
            </div>
          ) : tenders.length === 0 ? (
            <div className="p-6 text-center text-[#434655]">No activity yet</div>
          ) : (
            tenders.slice(0, 15).map((tender) => (
              <Link
                key={tender.id}
                href={`/dashboard/tenders/${tender.id}/overview`}
                className="p-4 flex items-center gap-4 hover:bg-[#F2F3FF] transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#131B2E] truncate">{tender.filename}</p>
                  <p className="text-xs text-[#737686] mt-1 font-mono">{tender.raw_status}</p>
                </div>
                <Badge variant={getStatusVariant(tender.status)}>{getStatusLabel(tender.status)}</Badge>
                <span className="text-xs text-[#737686] whitespace-nowrap">{formatDateTime(tender.created_at)}</span>
              </Link>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
