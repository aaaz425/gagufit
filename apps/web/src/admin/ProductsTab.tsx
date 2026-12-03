"use client";

import {
  useAddProduct,
  useAdminProducts,
  useUpdateProduct,
} from "@gagufit/api";
import { formatDay } from "@gagufit/core";
import {
  FURNITURE_COLORS,
  FURNITURE_PRESETS,
  type ProductRow,
} from "@gagufit/data";
import { LoaderCircle, Plus } from "lucide-react";
import { useState } from "react";
import { CELL, NUM, Table, TEXT_BUTTON } from "./table";
import { FIELD } from "@/community/shared";
import {
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
} from "@/rooms/Modal";

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function ProductsTab() {
  const products = useAdminProducts();
  // null 닫힘, "new" 추가, 그 외 수정할 줄
  const [editing, setEditing] = useState<ProductRow | "new" | null>(null);

  if (products.isPending)
    return <p className="text-sm text-ink-muted">불러오는 중</p>;
  if (products.isError)
    return (
      <p role="alert" className="text-sm text-danger">
        불러오지 못했어요
      </p>
    );

  return (
    <>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setEditing("new")}
          className={`${BUTTON_PRIMARY} gap-2`}
        >
          <Plus size={16} aria-hidden />
          상품 추가
        </button>
      </div>
      <Table head={["id", "이름", "분류", "크기 (cm)", "가격", "기준일", ""]}>
        {products.data.map((p) => (
          <tr key={p.id}>
            <td className={`${CELL} max-w-[200px]`}>
              <span className="block truncate text-ink-muted" title={p.id}>
                {p.id}
              </span>
            </td>
            <td className={`${CELL} max-w-[240px]`}>
              <span className="block truncate" title={p.name}>
                {p.name}
              </span>
            </td>
            <td className={`${CELL} whitespace-nowrap`}>{p.base}</td>
            <td className={NUM}>
              {p.width} × {p.depth} × {p.height}
            </td>
            <td className={`${NUM} text-right`}>
              {p.price.toLocaleString("ko-KR")}원
            </td>
            <td className={`${NUM} text-ink-muted`}>
              {formatDay(p.checked_at)}
            </td>
            <td className={`${CELL} text-right`}>
              <button
                type="button"
                onClick={() => setEditing(p)}
                className={`${TEXT_BUTTON} bg-primary-soft text-primary hover:bg-primary hover:text-white`}
              >
                수정
              </button>
            </td>
          </tr>
        ))}
      </Table>
      {editing && (
        <ProductModal
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

const today = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** 추가(row null)와 수정 - id는 저장된 방의 presetId라 수정에서는 고정 */
function ProductModal({
  row,
  onClose,
}: {
  row: ProductRow | null;
  onClose: () => void;
}) {
  const add = useAddProduct();
  const update = useUpdateProduct();
  const pending = add.isPending || update.isPending;
  const failed = add.isError || update.isError;

  const [id, setId] = useState(row?.id ?? "");
  const [base, setBase] = useState(row?.base ?? "");
  const [name, setName] = useState(row?.name ?? "");
  const [size, setSize] = useState({
    width: String(row?.width ?? ""),
    depth: String(row?.depth ?? ""),
    height: String(row?.height ?? ""),
  });
  const [color, setColor] = useState(row?.color ?? "");
  const [url, setUrl] = useState(row?.url ?? "");
  const [price, setPrice] = useState(String(row?.price ?? ""));
  const [imageUrl, setImageUrl] = useState(row?.image_url ?? "");

  const dims = [size.width, size.depth, size.height].map(Number);
  const valid =
    (row !== null ||
      (ID_PATTERN.test(id) && !Object.hasOwn(FURNITURE_PRESETS, id))) &&
    Object.hasOwn(FURNITURE_PRESETS, base) &&
    name.trim() !== "" &&
    dims.every((n) => Number.isInteger(n) && n > 0) &&
    url.trim() !== "" &&
    Number.isInteger(Number(price)) &&
    Number(price) > 0;

  const submit = () => {
    if (!valid || pending) return;
    const fields = {
      base,
      name: name.trim(),
      width: dims[0],
      depth: dims[1],
      height: dims[2],
      color: color || null,
      url: url.trim(),
      price: Number(price),
      // 가격이 바뀌면 기준일도 오늘로
      checked_at: row && Number(price) === row.price ? row.checked_at : today(),
      image_url: imageUrl.trim() || null,
    };
    const opts = { onSuccess: onClose };
    if (row) update.mutate({ id: row.id, fields }, opts);
    else add.mutate({ id, ...fields }, opts);
  };

  return (
    <Modal
      title={row ? "상품 수정" : "상품 추가"}
      onClose={onClose}
      fullOnMobile
      locked={pending}
    >
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 pt-4">
          <Field label="id">
            <input
              value={id}
              onChange={(e) => setId(e.target.value)}
              readOnly={row !== null}
              placeholder="chair-brand-model"
              className={`${FIELD} h-11 read-only:bg-surface read-only:text-ink-muted`}
            />
          </Field>
          <Field label="분류">
            <select
              value={base}
              onChange={(e) => setBase(e.target.value)}
              className={`${FIELD} h-11`}
            >
              <option value="" disabled>
                선택
              </option>
              {Object.values(FURNITURE_PRESETS).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.id})
                </option>
              ))}
            </select>
          </Field>
          <Field label="이름">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${FIELD} h-11`}
            />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["width", "가로"],
                ["depth", "세로"],
                ["height", "높이"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={`${label} (cm)`}>
                <input
                  inputMode="numeric"
                  value={size[key]}
                  onChange={(e) =>
                    setSize((s) => ({ ...s, [key]: e.target.value }))
                  }
                  className={`${FIELD} h-11 tabular-nums`}
                />
              </Field>
            ))}
          </div>
          <Field label="색">
            <select
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className={`${FIELD} h-11`}
            >
              <option value="">분류 기본색</option>
              {Object.values(FURNITURE_COLORS).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="쿠팡 파트너스 링크">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className={`${FIELD} h-11`}
            />
          </Field>
          <Field label="가격 (원)">
            <input
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={`${FIELD} h-11 tabular-nums`}
            />
          </Field>
          {row && (
            <p className="-mt-2 text-xs text-ink-muted">
              가격을 바꾸면 기준일이 오늘로 바뀌어요 (현재{" "}
              {formatDay(row.checked_at)})
            </p>
          )}
          <Field label="사진 주소">
            <input
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className={`${FIELD} h-11`}
            />
          </Field>
        </div>
        {failed && (
          <p role="alert" className="px-6 pt-2 text-sm text-danger">
            저장하지 못했어요. 입력을 확인해 주세요
          </p>
        )}
        <ModalActions>
          <ModalCancel disabled={pending} />
          <button
            type="submit"
            disabled={!valid || pending}
            className={`${BUTTON_PRIMARY} gap-2`}
          >
            {pending && (
              <LoaderCircle size={16} className="animate-spin" aria-hidden />
            )}
            저장
          </button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink">{label}</span>
      {children}
    </label>
  );
}
