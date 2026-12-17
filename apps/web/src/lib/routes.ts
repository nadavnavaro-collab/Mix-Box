/** Every URL of the store, built in one place. */
export const ROUTE_PATTERNS = {
  home: '/',
  shop: '/shop',
  product: '/products/:urlName',
  login: '/login',
  buildYourBox: '/build-your-box',
  cart: '/cart',
  checkout: '/checkout',
  orders: '/orders',
  order: '/orders/:orderNumber',
} as const;

export const SEARCH_PARAMS = {
  category: 'category',
  search: 'q',
  inStock: 'inStock',
  sort: 'sort',
  size: 'size',
  participants: 'participants',
  event: 'event',
  box: 'box',
  built: 'built',
  tab: 'tab',
  aiBox: 'aiBox',
  aiParticipants: 'aiParticipants',
  returnTo: 'returnTo',
  page: 'page',
} as const;

export type LoginTab = 'login' | 'register';

/** The Build Your Box screen's tabs: the quick pick, or the free-text search. */
export const BUILD_TABS = ['pick', 'ai'] as const;
export type BuildTab = (typeof BUILD_TABS)[number];

/** The `built` param's value: "בנו לי בוקס" was pressed for the URL's event. */
export const BUILT = '1';

/**
 * What the Build Your Box URL holds. Each tab has its own box, so neither
 * overwrites the other. The quick pick stores facts, not a derived box:
 * `?event=match-night&participants=6&built=1` is the event's box, with its
 * reason; `?box=couples-games&participants=2` is a box chosen directly (the
 * Date Night switch, a link from Home). `aiBox` and `aiParticipants` are the
 * search's opened pick, and `tab` chooses which one shows.
 */
export type BuildYourBoxLink = {
  tab?: BuildTab;
  /** A box chosen directly on the quick pick (the Date Night switch, Home). */
  box?: string;
  /** The quick pick's count. */
  participants?: number;
  /** The quick pick's event: its slide, and its reason for the box. */
  event?: string;
  /** "בנו לי בוקס" was pressed: show the event's own box. */
  built?: boolean;
  /** The "ספרו לנו במילים" tab's opened pick. */
  aiBox?: string;
  /** The count that pick is packed for. */
  aiParticipants?: number;
};

export const routes = {
  home: () => ROUTE_PATTERNS.home,
  cart: () => ROUTE_PATTERNS.cart,
  checkout: () => ROUTE_PATTERNS.checkout,
  /** The first page needs no parameter. */
  orders: (page = 1) =>
    page > 1
      ? `${ROUTE_PATTERNS.orders}?${new URLSearchParams({ [SEARCH_PARAMS.page]: String(page) })}`
      : ROUTE_PATTERNS.orders,
  order: (orderNumber: string) =>
    `${ROUTE_PATTERNS.orders}/${encodeURIComponent(orderNumber)}`,
  shop: (category?: string) =>
    category
      ? `${ROUTE_PATTERNS.shop}?${new URLSearchParams({ [SEARCH_PARAMS.category]: category })}`
      : ROUTE_PATTERNS.shop,
  product: (urlName: string, sizeId?: number) => {
    const path = `/products/${encodeURIComponent(urlName)}`;
    return sizeId === undefined
      ? path
      : `${path}?${new URLSearchParams({ [SEARCH_PARAMS.size]: String(sizeId) })}`;
  },
  login: ({ returnTo, tab }: { returnTo?: string; tab?: LoginTab } = {}) => {
    const params = new URLSearchParams();
    if (tab) params.set(SEARCH_PARAMS.tab, tab);
    if (returnTo) params.set(SEARCH_PARAMS.returnTo, returnTo);
    const search = params.toString();
    return search ? `${ROUTE_PATTERNS.login}?${search}` : ROUTE_PATTERNS.login;
  },
  buildYourBox: ({
    tab,
    box,
    participants,
    event,
    built,
    aiBox,
    aiParticipants,
  }: BuildYourBoxLink = {}) => {
    const params = new URLSearchParams();
    if (tab && tab !== 'pick') params.set(SEARCH_PARAMS.tab, tab);
    if (box) params.set(SEARCH_PARAMS.box, box);
    if (participants !== undefined) {
      params.set(SEARCH_PARAMS.participants, String(participants));
    }
    if (event) params.set(SEARCH_PARAMS.event, event);
    if (built) params.set(SEARCH_PARAMS.built, BUILT);
    if (aiBox) params.set(SEARCH_PARAMS.aiBox, aiBox);
    if (aiParticipants !== undefined) {
      params.set(SEARCH_PARAMS.aiParticipants, String(aiParticipants));
    }
    const query = params.toString();
    return query
      ? `${ROUTE_PATTERNS.buildYourBox}?${query}`
      : ROUTE_PATTERNS.buildYourBox;
  },
};

/** Sections of the Home page other pages link to (`/#how`). */
export const HOME_ANCHORS = {
  popular: 'popular',
  how: 'how',
} as const;
