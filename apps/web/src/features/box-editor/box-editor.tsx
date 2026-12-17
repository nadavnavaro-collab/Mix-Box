import {
  type BoxDetail,
  BoxGroup,
  type BoxItem,
  type BoxLine,
} from '@mixbox/contracts';
import { useEffect, useMemo, useReducer, useState } from 'react';
import type { AddBoxToCart } from '../../components/add-to-cart-button';
import { BOX_COPY } from '../../components/copy';
import { BoxNotice } from '../../components/box-notice';
import { linesOf } from '../../lib/box-lines';
import { routes } from '../../lib/routes';
import { Button } from '../../ui/button';
import { AddToGroupPanel } from './components/add-to-group-panel';
import { EditorLine } from './components/editor-line';
import { PriceSummary } from './components/price-summary';
import { RemoveWarningDialog } from './components/remove-warning-dialog';
import { BOX_EDITOR_COPY } from './copy';
import {
  isEdited,
  itemsByGroup,
  notInBox,
  sameKindFirst,
  optionSwap,
  packedLineOf,
  stockOf,
} from './editor-view';
import {
  useBoxQuote,
  useCategories,
  useCategoriesProducts,
  useProduct,
  useProducts,
} from './hooks';
import { boxEditorReducer, editorStateOf, lastOfGroup } from './reducer';
import { clearSavedEdit, restoredEdit, writeSavedEdit } from './saved-edit';

/** How many products "+ הוספה" offers per group. */
const ADD_CHOICES = 6;

export type BoxEditorProps = {
  /** The packed box the edit starts from. Give the editor a `key` per box and count. */
  box: BoxDetail;
  /** A newer packed box is loading. */
  busy?: boolean;
  /**
   * Keeps this edit apart from another place's edit of the same box and count
   * (the Build Your Box screen's AI tab). Give the editor a `key` per scope too.
   */
  scope?: string;
  /** The cart button, given the box as edited now; the app passes the cart's. */
  addToCart?: AddBoxToCart;
};

/**
 * The detailed box, editable: every change re-prices through the API, the
 * edit is kept for the session per box and count, and "החזרה לבוקס המומלץ"
 * restores the packed box.
 */
export function BoxEditor({
  box,
  busy = false,
  scope,
  addToCart,
}: BoxEditorProps) {
  const packed = useMemo(() => linesOf(box), [box]);
  // The lines and the stock they stay within: the packed box's, extended by
  // the sizes each edit brings in
  const [{ lines }, dispatch] = useReducer(boxEditorReducer, box, (packedBox) =>
    editorStateOf(packedBox, restoredEdit(packedBox, scope) ?? undefined),
  );
  const [adding, setAdding] = useState<BoxGroup | null>(null);
  const [removing, setRemoving] = useState<BoxItem | null>(null);
  const quote = useBoxQuote(box.urlName, lines);
  const edited = isEdited(lines, packed);

  useEffect(() => {
    if (edited) writeSavedEdit(box.urlName, box.participants, lines, scope);
    else clearSavedEdit(box.urlName, box.participants, scope);
  }, [edited, lines, box.urlName, box.participants, scope]);

  const packedItems = box.lines.flatMap((line) => line.items);
  const groups = itemsByGroup(lines, quote.data?.lines ?? [], packedItems);
  const shownItems = Object.values(groups).flat();
  const percent = quote.data?.price.percent ?? 0;

  /** Removing the last item of a discounted box's group asks first. */
  const remove = (item: BoxItem) => {
    if (percent > 0 && lastOfGroup(shownItems, item.variant.id))
      setRemoving(item);
    else dispatch({ type: 'remove', variantId: item.variant.id });
  };

  return (
    <section
      aria-labelledby="box-result"
      aria-busy={busy}
      className="flex flex-col gap-6 lg:flex-row lg:items-start"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <Header box={box} />
        {edited && (
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => dispatch({ type: 'reset', lines: packed })}
          >
            {BOX_EDITOR_COPY.box.backToPacked}
          </Button>
        )}
        {Object.values(BoxGroup).map((group) => (
          <GroupCard
            key={group}
            group={group}
            items={groups[group]}
            box={box}
            inBox={shownItems}
            adding={adding === group}
            onToggleAdd={() => setAdding(adding === group ? null : group)}
            onAdd={(variantId, inStock) =>
              dispatch({ type: 'add', variantId, inStock })
            }
            onPackages={(item, packages) =>
              dispatch({
                type: 'setPackages',
                variantId: item.variant.id,
                packages,
              })
            }
            onSize={(item, variantId) =>
              dispatch({
                type: 'changeSize',
                variantId: item.variant.id,
                to: variantId,
                inStock:
                  item.sizes.find((size) => size.id === variantId)?.inStock ??
                  0,
              })
            }
            onOption={(line, option) =>
              dispatch(optionSwap(line, option, lines))
            }
            onReplace={(item, to, inStock) =>
              dispatch({
                type: 'replace',
                variantId: item.variant.id,
                to,
                inStock,
              })
            }
            onRemove={remove}
          />
        ))}
        {box.notices.length > 0 && (
          <section
            aria-labelledby="box-notices"
            className="flex flex-col gap-2 rounded-card border border-line px-6 py-5"
          >
            <h3 id="box-notices" className="m-0 text-heading font-bold">
              {BOX_EDITOR_COPY.box.notices}
            </h3>
            {box.notices.map((notice) => (
              <BoxNotice
                key={`${notice.kind}-${notice.productName}`}
                notice={notice}
              />
            ))}
          </section>
        )}
      </div>
      <PriceSummary
        quote={lines.length > 0 ? quote.data : undefined}
        updating={quote.isFetching}
        failed={lines.length > 0 && quote.isError}
        cartAction={addToCart?.({
          boxUrlName: box.urlName,
          participants: box.participants,
          lines,
        })}
      />
      {removing && (
        <RemoveWarningDialog
          open
          group={removing.group}
          percent={percent}
          onConfirm={() => {
            dispatch({ type: 'remove', variantId: removing.variant.id });
            setRemoving(null);
          }}
          onCancel={() => setRemoving(null)}
        />
      )}
    </section>
  );
}

function Header({ box }: { box: BoxDetail }) {
  const copy = BOX_COPY.result;
  return (
    <div className="flex flex-wrap items-center gap-6 rounded-hero bg-surface p-6">
      <img
        src={box.imagePath}
        alt=""
        className="h-20 w-28 rounded-2xl bg-line object-contain"
      />
      <div className="flex min-w-60 flex-1 flex-col gap-2">
        <span className="text-body font-bold text-brand">{copy.ready}</span>
        <h2 id="box-result" className="m-0 text-heading font-extrabold">
          {copy.heading(box.title, box.participants)}
        </h2>
        <p className="m-0 text-lead leading-relaxed text-ink-body">
          {box.description}
        </p>
      </div>
    </div>
  );
}

type GroupCardProps = {
  group: BoxGroup;
  items: BoxItem[];
  box: BoxDetail;
  inBox: BoxItem[];
  adding: boolean;
  onToggleAdd: () => void;
  /** The picked size and its stock. */
  onAdd: (variantId: number, inStock: number) => void;
  onPackages: (item: BoxItem, packages: number) => void;
  onSize: (item: BoxItem, variantId: number) => void;
  onOption: (line: BoxLine, option: BoxLine['options'][number]) => void;
  /** The picked size and its stock. */
  onReplace: (item: BoxItem, variantId: number, inStock: number) => void;
  onRemove: (item: BoxItem) => void;
};

/** One core group: its items, "+ הוספה", and "empty — no discount". */
function GroupCard({
  group,
  items,
  box,
  inBox,
  adding,
  onToggleAdd,
  onAdd,
  ...line
}: GroupCardProps) {
  const label = BOX_COPY.groups[group];
  const copy = BOX_EDITOR_COPY;
  return (
    <section
      aria-labelledby={`group-${group}`}
      className="flex flex-col gap-3 rounded-card border border-line px-6 py-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`group-${group}`} className="m-0 text-heading font-bold">
          {label}
        </h3>
        <div className="flex items-center gap-2">
          {items.length === 0 && (
            <span className="rounded-full bg-tile-games px-3 py-1 text-caption font-bold">
              {copy.box.emptyGroup}
            </span>
          )}
          <Button
            variant="secondary"
            aria-expanded={adding}
            aria-label={copy.add.openLabel(label)}
            onClick={onToggleAdd}
          >
            + {copy.add.open}
          </Button>
        </div>
      </div>
      {adding && (
        <AddSlot
          group={group}
          label={label}
          inBox={inBox}
          onAdd={onAdd}
          onClose={onToggleAdd}
        />
      )}
      {items.map((item) => (
        <LineSlot
          key={item.variant.id}
          item={item}
          box={box}
          inBox={inBox}
          {...line}
        />
      ))}
    </section>
  );
}

type LineSlotProps = Pick<
  GroupCardProps,
  | 'box'
  | 'inBox'
  | 'onPackages'
  | 'onSize'
  | 'onOption'
  | 'onReplace'
  | 'onRemove'
> & { item: BoxItem };

/** An item with its sizes, its packed line's options and notices, and what may replace it. */
function LineSlot({
  item,
  box,
  inBox,
  onPackages,
  onSize,
  onOption,
  onReplace,
  onRemove,
}: LineSlotProps) {
  // Alternatives are loaded only once "החלפה" is opened: the product (for its
  // category), then the products of that category, its subcategory first
  const [wantAlternatives, setWantAlternatives] = useState(false);
  const product = useProduct(item.productUrlName, wantAlternatives);
  const category = product.data?.category.urlName;
  const sameKind = useProducts({ category }, category !== undefined);
  const line = packedLineOf(box, item.variant.id);
  // A line's options and notices show once, under its last item
  const last =
    line?.items[line.items.length - 1].variant.id === item.variant.id;
  const alternatives =
    sameKind.data && product.data
      ? sameKindFirst(
          notInBox(sameKind.data.data, inBox),
          product.data.subcategory.urlName,
        )
      : undefined;
  return (
    <div className="flex flex-col gap-2">
      <EditorLine
        item={item}
        sizes={item.sizes}
        options={line && last ? line.options : []}
        alternatives={alternatives}
        onReplaceOpen={() => setWantAlternatives(true)}
        onPackages={(packages) => onPackages(item, packages)}
        onSize={(variantId) => onSize(item, variantId)}
        onOption={(option) => line && onOption(line, option)}
        onReplace={(to) => onReplace(item, to, stockOf(alternatives ?? [], to))}
        onRemove={() => onRemove(item)}
      />
      {line &&
        last &&
        line.notices.map((notice) => (
          <BoxNotice key={notice.kind} notice={notice} />
        ))}
    </div>
  );
}

/** "+ הוספה" for one group: its categories' products, in stock and not in the box. */
function AddSlot({
  group,
  label,
  inBox,
  onAdd,
  onClose,
}: {
  group: BoxGroup;
  label: string;
  inBox: BoxItem[];
  onAdd: (variantId: number, inStock: number) => void;
  onClose: () => void;
}) {
  const categories = useCategories();
  const ofGroup = (categories.data ?? []).filter(
    (category) => category.boxGroup === group,
  );
  const { products, isPending } = useCategoriesProducts(
    ofGroup.map((category) => category.urlName),
    categories.isSuccess,
  );
  // Until the group's products arrive there is nothing to say "none left" about
  const choices =
    categories.isPending || isPending
      ? undefined
      : notInBox(products, inBox).slice(0, ADD_CHOICES);
  return (
    <AddToGroupPanel
      groupLabel={label}
      products={choices}
      shopHref={routes.shop(ofGroup[0]?.urlName)}
      onAdd={(variantId) => onAdd(variantId, stockOf(choices ?? [], variantId))}
      onClose={onClose}
    />
  );
}
