"use client";

import { useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import {
  createBrowserApiClient,
  extractApiErrorMessage,
  type components,
} from "@jpan/api-client";
import { Pon } from "@/components/Pon";

type PonStateDto = components["schemas"]["PonStatePayload"];
type PonSlot = "head" | "eyes" | "neck" | "ear";

const SLOT_LABELS: Record<PonSlot, string> = {
  head: "Đầu",
  eyes: "Mắt",
  neck: "Cổ",
  ear: "Tai",
};

const RARITY_STYLES: Record<string, string> = {
  common: "bg-[var(--kotoba-mint)] text-[var(--kotoba-navy)]",
  rare: "bg-[#DDF1FF] text-[var(--kotoba-navy)]",
  epic: "bg-[#FFC83D] text-[var(--kotoba-navy)]",
  legendary: "bg-[#FF8FA3] text-[var(--kotoba-navy)]",
};

interface PonWardrobeClientProps {
  initialPon: PonStateDto;
}

export function PonWardrobeClient({ initialPon }: PonWardrobeClientProps) {
  const router = useRouter();
  const [pon, setPon] = useState<PonStateDto>(initialPon);
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const equippedList = Object.values(pon.equippedBySlot)
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((item) => ({
      id: item.id,
      slug: item.slug,
      slot: item.slot,
      nameVi: item.nameVi,
      assetUrl: item.assetUrl,
    }));

  async function handleEquip(slot: PonSlot, itemId: string | null) {
    setBusySlot(slot);
    setStatusError(null);
    try {
      const client = createBrowserApiClient();
      const { data, error, response } = await client.POST("/api/v1/pon/equip", {
        body: { slot, itemId },
      });
      if (!response.ok || !data?.ok) {
        setStatusError(
          extractApiErrorMessage(error, "Không thể cập nhật phụ kiện lúc này."),
        );
        return;
      }
      setPon(data.data);
      router.refresh();
    } catch {
      setStatusError("Mất kết nối tới máy chủ. Vui lòng thử lại.");
    } finally {
      setBusySlot(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--color-sky-dark)]">
            Linh vật đồng hành
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[var(--kotoba-navy)]">
            Tủ đồ của Pon
          </h1>
          <p className="mt-1 text-sm text-[var(--kotoba-text-body)]">
            Giữ chuỗi ngày học để mở khóa phụ kiện cho Pon. Mất chuỗi vẫn giữ nguyên món đã mở!
          </p>
        </div>
        <Link
          href={"/home" as Route}
          className="kotoba-btn-secondary inline-flex min-h-[44px] items-center rounded-2xl px-4 py-2 text-sm"
        >
          ← Quay lại Hôm nay
        </Link>
      </div>

      {/* Preview Hero */}
      <section
        aria-label="Xem trước Pon"
        className="kotoba-card-playful bg-[var(--kotoba-cream)] p-6 sm:p-8"
      >
        <div className="flex flex-col items-center gap-6 md:flex-row md:justify-between">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <Pon
              state={pon.ponMood as "idle" | "happy" | "cheer" | "sleepy" | "miss"}
              streakDays={pon.streakCurrent}
              isAuthenticated
              equippedItems={equippedList}
              dialogOverride={pon.dialog}
              sizeClassName="w-36 sm:w-44"
            />
            <div className="space-y-2 text-center sm:text-left">
              <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                <span className="rounded-full border-2 border-[var(--kotoba-navy)] bg-[var(--kotoba-sun)] px-3 py-1 text-xs font-extrabold text-[var(--kotoba-navy)]">
                  🔥 Chuỗi hiện tại: {pon.streakCurrent} ngày
                </span>
                <span className="rounded-full border-2 border-[var(--kotoba-navy)] bg-[#DDF1FF] px-3 py-1 text-xs font-extrabold text-[var(--kotoba-navy)]">
                  🧊 Đóng băng: {pon.freezes}/2
                </span>
                <span className="rounded-full border-2 border-[var(--kotoba-navy)] bg-white px-3 py-1 text-xs font-extrabold text-[var(--kotoba-navy)]">
                  🎒 Đã mở: {pon.unlockedCount}/{pon.totalCount}
                </span>
              </div>
              <p className="text-base font-extrabold text-[var(--kotoba-navy)]">
                Đang mặc {equippedList.length} / 4 vị trí phụ kiện
              </p>
              <p className="text-xs text-[#223656]">
                Mỗi vị trí (đầu, mắt, cổ, tai) mặc tối đa 1 món. Bấm vào Pon để nghe 1 từ vựng hôm nay!
              </p>
            </div>
          </div>
        </div>
      </section>

      {statusError && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-[#E0475B] bg-rose-50 px-4 py-3 text-sm font-bold text-[#9F1239]"
        >
          {statusError}
        </div>
      )}

      {/* 4 Accessory Slots */}
      <section aria-label="Danh sách phụ kiện của Pon" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {pon.items.map((item) => {
          const slotLabel = SLOT_LABELS[item.slot as PonSlot] ?? item.slot;
          const isBusy = busySlot === item.slot;
          return (
            <div
              key={item.id}
              className={`flex flex-col justify-between rounded-3xl border-2 p-5 transition-all ${
                item.unlocked
                  ? item.equipped
                    ? "border-[var(--kotoba-navy)] bg-white shadow-[0_6px_0_#16233B]"
                    : "border-[#16233B]/20 bg-white hover:border-[var(--kotoba-navy)]"
                  : "border-dashed border-slate-300 bg-slate-50/90 opacity-70"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-[var(--kotoba-navy)]/30 bg-[var(--kotoba-cream)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--kotoba-navy)]">
                    Vị trí: {slotLabel}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      RARITY_STYLES[item.rarity] ?? "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {item.rarity}
                  </span>
                </div>

                <div className="my-4 flex h-32 items-center justify-center rounded-2xl bg-[var(--kotoba-sky)]/35 p-3">
                  <img
                    src={item.assetUrl}
                    alt={item.nameVi}
                    width={120}
                    height={120}
                    className={`h-24 w-24 object-contain ${item.unlocked ? "" : "grayscale opacity-60"}`}
                  />
                </div>

                <h2 className="text-base font-extrabold text-[var(--kotoba-navy)]">
                  {item.nameVi}
                </h2>
                <p className="mt-1 text-xs font-medium text-[#223656]">
                  {item.unlocked
                    ? "Đã mở khóa vĩnh viễn"
                    : `Chưa mở · ${item.unlockRequirementVi}`}
                </p>
              </div>

              <div className="mt-4">
                {item.unlocked ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void handleEquip(
                        item.slot as PonSlot,
                        item.equipped ? null : item.id,
                      )
                    }
                    className={`w-full min-h-[42px] rounded-2xl px-4 py-2 text-xs font-extrabold transition ${
                      item.equipped
                        ? "border-2 border-[var(--kotoba-navy)] bg-[var(--kotoba-sun)] text-[var(--kotoba-navy)]"
                        : "kotoba-btn-primary"
                    }`}
                  >
                    {isBusy
                      ? "Đang lưu..."
                      : item.equipped
                        ? "Đang mặc · Bấm để tháo"
                        : "Mặc phụ kiện"}
                  </button>
                ) : (
                  <span className="inline-flex min-h-[42px] w-full items-center justify-center rounded-2xl border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-500">
                    🔒 Cần chuỗi {item.unlockValue} ngày
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
