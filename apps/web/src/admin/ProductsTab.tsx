"use client";

import {
  ADMIN_PAGE_SIZE,
  useAddProduct,
  useAdminProducts,
  useUpdateProduct,
} from "@gagufit/api";
import {
  currentPresetId,
  formatDay,
  type FurnitureCategory,
} from "@gagufit/core";
import {
  FURNITURE_COLORS,
  FURNITURE_PRESETS,
  type ProductRow,
} from "@gagufit/data";
import { LoaderCircle, Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Select } from "./Select";
import { Pagination, parsePage } from "@/site/Pagination";
import { adminHref } from "./url";
import { CATEGORY_GROUPS, CATEGORY_LABELS } from "@/editor/labels";
import { CELL, NUM, Table, TEXT_BUTTON } from "./table";
import { FIELD } from "@/community/shared";
import { useEditor } from "@/editor/store";
import {
  BUTTON_PRIMARY,
  Modal,
  ModalActions,
  ModalCancel,
} from "@/rooms/Modal";

const presetOfBase = (base: string) => {
  const id = currentPresetId(base);
  return Object.hasOwn(FURNITURE_PRESETS, id) ? FURNITURE_PRESETS[id] : null;
};

/** 표 분류 열 - 편집기 가구 목록과 같은 한국어 카테고리 이름 */
const categoryName = (base: string) => {
  const preset = presetOfBase(base);
  return preset ? CATEGORY_LABELS[preset.category] : base;
};

/** 그룹에 속한 base 프리셋 id들 */
const basesOf = (categories: readonly FurnitureCategory[]) =>
  Object.values(FURNITURE_PRESETS)
    .filter((p) => categories.includes(p.category))
    .map((p) => p.id);

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function ProductsTab() {
  const router = useRouter();
  const params = useSearchParams();
  const group = CATEGORY_GROUPS.find((g) => g.label === params.get("group"));
  const bases = group?.categories && basesOf(group.categories);
  const q = params.get("q") ?? "";
  const page = parsePage(params.get("page"));
  const products = useAdminProducts({ bases, q, page });
  // null 닫힘, "new" 추가, 그 외 수정할 줄
  const [editing, setEditing] = useState<ProductRow | "new" | null>(null);

  // 처리하다 보면 마지막 쪽이 비므로 1쪽으로
  const emptyPage = products.data?.rows.length === 0 && page > 1;
  useEffect(() => {
    if (emptyPage)
      router.replace(adminHref(params, { page: null }), { scroll: false });
  }, [emptyPage, params, router]);

  // 입력은 바로 보이고 주소는 잠시 뒤 바꿈 - 글자마다 기록이 쌓이지 않게 replace
  const [text, setText] = useState(q);
  useEffect(() => {
    if (text === q) return;
    const t = setTimeout(
      () =>
        router.replace(adminHref(params, { q: text, page: null }), {
          scroll: false,
        }),
      300,
    );
    return () => clearTimeout(t);
  }, [text, q, params, router]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          label="분류"
          value={group && group.categories ? group.label : ""}
          options={CATEGORY_GROUPS.map((g) => ({
            value: g.categories ? g.label : "",
            label: g.label,
          }))}
          onChange={(v) =>
            router.push(adminHref(params, { group: v, page: null }), {
              scroll: false,
            })
          }
        />
        <input
          type="search"
          aria-label="이름 검색"
          placeholder="이름 검색"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className={`${FIELD} h-11 w-auto min-w-40 flex-1 md:max-w-xs md:flex-none`}
        />
        <button
          type="button"
          onClick={() => setEditing("new")}
          className={`${BUTTON_PRIMARY} ml-auto gap-2`}
        >
          <Plus size={16} aria-hidden />
          상품 추가
        </button>
      </div>
      {products.isPending ? (
        <p className="text-sm text-ink-muted">불러오는 중</p>
      ) : products.isError ? (
        <p role="alert" className="text-sm text-danger">
          불러오지 못했어요
        </p>
      ) : products.data.rows.length === 0 ? (
        <p className="text-sm text-ink-muted">상품이 없어요</p>
      ) : (
        <Table head={["id", "이름", "분류", "크기 (cm)", "가격", "기준일", ""]}>
          {products.data.rows.map((p) => (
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
              <td className={`${CELL} whitespace-nowrap`}>
                {categoryName(p.base)}
              </td>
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
      )}
      {products.data && (
        <Pagination
          page={page}
          total={products.data.total}
          pageSize={ADMIN_PAGE_SIZE}
          hrefFor={(n) =>
            adminHref(params, { page: n === 1 ? null : String(n) })
          }
        />
      )}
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
  const showToast = useEditor((s) => s.showToast);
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
    const opts = {
      onSuccess: () => {
        onClose();
        showToast({ message: row ? "저장했어요" : "상품을 추가했어요" });
      },
    };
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
          <Field label="분류" plain>
            <Select
              ariaLabel="분류"
              fullWidth
              value={base}
              placeholder="선택"
              options={Object.values(FURNITURE_PRESETS).map((p) => ({
                value: p.id,
                label: p.name,
              }))}
              onChange={setBase}
            />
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
          <Field label="색" plain>
            <Select
              ariaLabel="색"
              fullWidth
              value={color}
              options={[
                { value: "", label: "분류 기본색" },
                ...Object.values(FURNITURE_COLORS).map((c) => ({
                  value: c.id,
                  label: c.name,
                })),
              ]}
              onChange={setColor}
            />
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

// plain - 안에 눌러서 여는 목록이 있어 label로 감싸지 않음(감싸면 목록 항목을 눌러도 버튼이 다시 눌림)
function Field({
  label,
  plain,
  children,
}: {
  label: string;
  plain?: boolean;
  children: React.ReactNode;
}) {
  const Wrapper = plain ? "div" : "label";
  return (
    <Wrapper className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink">{label}</span>
      {children}
    </Wrapper>
  );
}
