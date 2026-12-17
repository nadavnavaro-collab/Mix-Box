import { configureStore, createSlice } from '@reduxjs/toolkit';

/**
 * Redux holds client-only state. Anything that comes from the API
 * (products, cart, health) lives in TanStack Query instead.
 * `ui` is a placeholder slice until the first feature needs one.
 */
const uiSlice = createSlice({
  name: 'ui',
  initialState: { ready: true },
  reducers: {},
});

export const store = configureStore({
  reducer: { ui: uiSlice.reducer },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
