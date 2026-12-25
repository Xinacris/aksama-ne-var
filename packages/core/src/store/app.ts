import { getLocale, i18n, setSoloCopy, t as tx } from "../i18n";
import { SEED_TIMESTAMP } from "../data/seed/build";
import { removedRecipes } from "../recipes/filters";
import { ingredientLabel, localizeRecipe, localizeTask } from "../domain/recipeText";
import { createStore } from "zustand/vanilla";
import type { DataContext } from "../data/context";
import type {
  Activity,
  ActivityType,
  Aisle,
  CookLog,
  CookingSession,
  Favorite,
  Household,
  ImportLog,
  LeftoverChoice,
  Match,
  Member,
  PantryAnswer,
  PantryItem,
  PlanDay,
  PlanItem,
  PrepTask,
  Recipe,
  RecipeTranslation,
  ShoppingCheck,
  ShoppingItem,
  Side,
  Slot,
  Swipe,
  Unit,
  User,
} from "../data/models";
import { STORAGE_ERROR_MESSAGE, StorageError } from "../data/storage";
import { addDays, listWindow, toIsoDate } from "../domain/dates";
import { isMatch } from "../domain/matching";
import * as plan from "../domain/plan";
import { menuFor } from "../domain/plan";
import * as placement from "../domain/placement";
import { leftoverSource } from "../domain/leftovers";
import { generatePrepTasks } from "../domain/prep";
import { consumePantry, generateList, planFinish, rowNeed, type ListRow } from "../domain/shopping";
import { changeSessionServings, parseCookTarget, sessionServings } from "../domain/cooking";
import { clampHouseholdSize, householdSizeOf, livesAlone, mealPortions, MAX_EATERS, plannedNeeds } from "../domain/portions";
import { recipeNeeds } from "../domain/scaling";
import { now, nowIso } from "../lib/clock";
import { slugify } from "../lib/text";
import { catalogEntry, normalizeIngredientName } from "../data/seed/ingredients";
import { suggestions } from "../services/suggestions";
import * as auth from "../services/auth";
import { AppError, messageOf } from "../services/errors";
import * as households from "../services/household";
import { seedDemo } from "../services/demo";

export type SyncState = "live" | "syncing" | "offline";
export type Status = "booting" | "anon" | "no-household" | "ready";

export interface Presence {
  userId: string;
  route: string;
  at: number;
}

export interface AppData {
  household: Household | null;
  members: Member[];
  people: User[];
  /** Recipes as shown: name, steps, prep labels and ingredient labels in the current language. */
  recipes: Recipe[];
  /** Recipes as stored (source language + translations): for editing and translating. */
  rawRecipes: Recipe[];
  favorites: Favorite[];
  planItems: PlanItem[];
  planDays: PlanDay[];
  cookLog: CookLog[];
  shoppingItems: ShoppingItem[];
  checks: ShoppingCheck[];
  pantry: PantryItem[];
  /** Answered pantry reminders ("week:…" / "day:…"), shared by the household. */
  pantryAnswers: PantryAnswer[];
  prepTasks: PrepTask[];
  swipes: Swipe[];
  matches: Match[];
  activity: Activity[];
  importLog: ImportLog[];
  cookingSessions: CookingSession[];
}

const EMPTY: AppData = {
  household: null,
  members: [],
  people: [],
  recipes: [],
  rawRecipes: [],
  favorites: [],
  planItems: [],
  planDays: [],
  cookLog: [],
  shoppingItems: [],
  checks: [],
  pantry: [],
  pantryAnswers: [],
  prepTasks: [],
  swipes: [],
  matches: [],
  activity: [],
  importLog: [],
  cookingSessions: [],
};

export interface Notice {
  kind: "error" | "info";
  text: string;
}

export interface RecipeInput {
  name: string;
  /** Language the text is written in (new recipes: the current language). */
  lang?: Recipe["lang"];
  translations?: Recipe["translations"];
  course: Recipe["course"];
  prepMinutes: number;
  cookMinutes: number;
  /** Undefined clears it on update. */
  waitMinutes?: number;
  servings: number;
  tags: string[];
  ingredients: Recipe["ingredients"];
  prepItems: Recipe["prepItems"];
  steps: string[];
  leftoverPolicy: Recipe["leftoverPolicy"];
  leftoverDays: number;
  freezerItem: string | null;
  source?: string;
  sourceUrl?: string;
  sourceAuthor?: string;
  sourcePlatform?: Recipe["sourcePlatform"];
  sourceThumbnailUrl?: string;
  writtenRecipeUrl?: string;
  sourceLang?: string;
  sourceText?: string;
}

export type InviteInfo =
  | { kind: "ok"; household: Household; owner: User | null; memberCount: number; favorites: Recipe[] }
  | { kind: "missing" }
  | { kind: "full"; household: Household }
  | { kind: "already-member"; household: Household };

export interface AppState extends AppData {
  status: Status;
  me: User | null;
  today: string;
  sync: SyncState;
  offlineWrites: number;
  presence: Record<string, Presence>;
  notice: Notice | null;
  route: string;

  boot(): Promise<void>;
  refresh(): Promise<void>;
  setRoute(route: string): void;
  dismissNotice(): void;
  setNotice(n: Notice | null): void;

  signUp(input: auth.SignUpInput): Promise<User>;
  /** "Hesapsız başla": no email, no password. */
  startAsGuest(): Promise<User>;
  logIn(input: { email: string; password: string }): Promise<User>;
  logOut(): void;
  /** "Hesabımı sil": the person, and their household's data when nobody else is in it. */
  deleteAccount(): Promise<void>;
  updateProfile(patch: { name?: string; avatarInitial?: string; locale?: "tr" | "en" }): Promise<void>;

  lookupInvite(code: string): Promise<InviteInfo>;
  createHousehold(): Promise<Household>;
  joinHousehold(code: string): Promise<Household>;
  leaveHousehold(): Promise<void>;
  setDinnerTime(time: string): Promise<void>;
  completeOnboarding(): Promise<void>;

  setFavorites(recipeIds: string[]): Promise<void>;
  toggleFavorite(recipeId: string): Promise<void>;
  addStubRecipe(name: string): Promise<Recipe>;

  addToPlan(args: { date: string; slot: Slot; recipeId: string; source: PlanItem["source"]; matchId?: string }): Promise<void>;
  removeFromPlan(itemId: string): Promise<void>;
  moveItem(itemId: string, toDate: string, toSlot: Slot): Promise<void>;
  /**
   * Drop a dish on a day (drag & drop or "Güne ekle"): it lands in its own category's slot.
   * `slot` answers "which slot?" for a recipe without a category, and is saved on the recipe.
   */
  dropOnDay(args: { date: string; recipeId: string; origin: placement.DropOrigin; matchId?: string; slot?: Slot }): Promise<placement.DropResult>;
  /** Move a planned dish to another day, into the same slot (swapping with what's there). */
  moveToDay(itemId: string, date: string): Promise<placement.DropResult>;
  /** Save which slot a recipe without a category belongs to (asked once). */
  setRecipeSlot(recipeId: string, slot: Slot): Promise<void>;
  ateOut(date: string): Promise<void>;
  clearAteOut(date: string): Promise<void>;
  sendBackToMatches(date: string): Promise<void>;
  moveToTomorrow(date: string): Promise<void>;
  approve(date: string): Promise<void>;
  /** Per-evening leftover choice (null = back to the defaults). */
  setLeftoverChoice(date: string, choice: LeftoverChoice | null): Promise<void>;
  /** Put a dolapta dish on an evening (shopping list skips it). */
  placeLeftover(args: { fromDate: string; recipeId: string; toDate: string; slot?: Slot }): Promise<void>;
  setLunchAtHome(setting: Pick<Household, "lunchAtHome" | "lunchDays">): Promise<void>;
  /** "Alkollü malzemelerde alternatifi kullan": the list buys the alcohol-free substitutes. */
  setAlcoholFreeSubstitutes(on: boolean): Promise<void>;
  /** "Evde kaç kişi yaşıyor?" Never below the number of app members. */
  setHouseholdSize(size: number): Promise<void>;
  /** "Bu yemeği kaç kişi yiyecek?" for one evening; an open cooking session follows from its next step. */
  setEaters(date: string, eaters: number): Promise<void>;
  /** The same question for a recipe cooked on its own (no plan). */
  setCookingEaters(sessionId: string, eaters: number): Promise<void>;
  /** "Yarına da kalsın": cook one more meal of this dish and plan it for tomorrow. */
  keepForTomorrow(itemId: string, on: boolean): Promise<void>;

  swipe(recipeId: string, date: string, slot: Slot, decision: Swipe["decision"]): Promise<Match | null>;

  toggleCheck(row: Pick<ListRow, "key" | "name" | "checkedBy"> & Partial<Pick<ListRow, "amounts" | "bought" | "manualItemId">>): Promise<void>;
  addManualItem(input: { name: string; quantity: number | null; unit: Unit | null; side?: Side; aisle?: Aisle; forRecipeId?: string | null }): Promise<void>;
  removeManualItem(id: string): Promise<void>;
  finishShopping(): Promise<number>;
  markHave(name: string): Promise<void>;
  unmarkHave(name: string): Promise<void>;

  /** "Evde ne var?": add items (catalog names or free text); an item already there gets the new amount. Returns how many were new. */
  addPantryItems(items: { name: string; quantity?: number | null; unit?: Unit | null }[]): Promise<number>;
  updatePantryItem(id: string, patch: { name?: string; quantity?: number | null; unit?: Unit | null; status?: PantryItem["status"] }): Promise<void>;
  removePantryItem(id: string): Promise<void>;
  /**
   * A reminder's quick check: var (have) / az kaldı (low) / yok (none, leaves the pantry and goes
   * back on the list). Records the answer for the household, which ends that reminder.
   */
  answerPantryCheck(answerKey: string, marks: Record<string, "have" | "low" | "none">): Promise<void>;

  completeTask(id: string): Promise<void>;
  undoTask(id: string): Promise<void>;

  createRecipe(input: RecipeInput, opts?: { imported?: boolean }): Promise<Recipe>;
  /** Count a produced import draft (usage shown in Ayarlar). Stores no link or caption. */
  logImport(entry: { platform: ImportLog["platform"]; provider: ImportLog["provider"] }): Promise<void>;
  updateRecipe(id: string, input: RecipeInput): Promise<Recipe>;
  /** Save a recipe's text in another language (Çevir / Translate); the source text is untouched. */
  saveTranslation(id: string, locale: "tr" | "en", translation: RecipeTranslation): Promise<void>;
  deleteRecipe(id: string): Promise<void>;

  /**
   * Open cooking mode: resume the household's session for this menu/recipe or start one.
   * `skipPrep` (nothing missing): a new session — or one still on "Başlamadan önce" — opens on step 1.
   */
  startCooking(key: string, recipeIds: string[], opts?: { skipPrep?: boolean; eaters?: number }): Promise<CookingSession | null>;
  updateCooking(id: string, patch: Partial<Pick<CookingSession, "phase" | "dishIndex" | "positions" | "checked" | "timers">>): Promise<void>;
  /** "Afiyet olsun": session done; a menu's evening becomes cooked (cook log, pantry). */
  finishCooking(id: string): Promise<void>;

  loadDemo(): Promise<void>;
  exportJson(): Promise<string>;
  resetAll(): Promise<void>;
}

/**
 * What the store needs from the platform it runs on. Web passes its browser
 * data context, `pagehide` and `navigator.onLine`; a phone passes its own.
 */
export interface AppPlatform {
  getData(): DataContext;
  /** Called once with a callback to run when the page/app goes away (presence "leave"). */
  onLeave?(cb: () => void): void;
  /** Network state: current value plus change notifications. */
  network?: { isOnline(): boolean; subscribe(cb: () => void): void };
}

let platform: AppPlatform | null = null;
let data: DataContext | null = null;
function ctx(): DataContext {
  if (!data) {
    if (!platform) throw new Error("configureApp() was not called");
    data = platform.getData();
  }
  return data;
}
/** Each app calls this once at startup. */
export function configureApp(p: AppPlatform) {
  platform = p;
}
/** Tests inject an in-memory context. */
export function setDataContext(next: DataContext | null) {
  data = next;
}

let presenceTimer: ReturnType<typeof setInterval> | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let unsubscribeBus: (() => void) | null = null;

export const appStore = createStore<AppState>()((set, get) => {
  // Recipes and prep labels are localized when loaded: a language switch reloads them.
  i18n.on("languageChanged", () => {
    if (get().status !== "booting" && data) void get().refresh();
  });

  /** Run an action: map storage/app errors to a calm notice, then reload. */
  async function run<T>(fn: () => Promise<T>, opts: { refresh?: boolean; rethrow?: boolean } = {}): Promise<T> {
    try {
      const out = await fn();
      if (get().sync === "offline") set((s) => ({ offlineWrites: s.offlineWrites + 1 }));
      if (opts.refresh !== false) await get().refresh();
      return out;
    } catch (e) {
      const text = e instanceof StorageError ? STORAGE_ERROR_MESSAGE[e.code] : messageOf(e);
      if (!(e instanceof AppError) || !opts.rethrow) set({ notice: { kind: "error", text } });
      if (opts.rethrow || e instanceof AppError) throw e;
      return undefined as T;
    }
  }

  function requireCtx() {
    const { me, household } = get();
    if (!me || !household) throw new AppError("no-household", tx("errors.noHousehold"));
    return { me, household };
  }

  async function log(type: ActivityType, payload: Activity["data"] = {}) {
    const { me, household } = get();
    if (!me || !household) return;
    await ctx().repos.activity.add({ householdId: household.id, actorId: me.id, type, data: payload, createdBy: me.id });
  }

  function planState(): plan.PlanState {
    const s = get();
    return { items: s.planItems, days: s.planDays, matches: s.matches, recipesById: recipesMap(s.recipes) };
  }

  async function applyOps(ops: plan.PlanOp[]) {
    const { me, household } = requireCtx();
    const { repos } = ctx();
    for (const o of ops) {
      switch (o.op) {
        case "addItem":
          await repos.plan.addItem({ ...o.row, householdId: household.id });
          break;
        case "updateItem":
          await repos.plan.updateItem(o.id, o.patch);
          break;
        case "removeItem":
          await repos.plan.removeItem(o.id);
          break;
        case "upsertDay":
          await repos.plan.upsertDay(household.id, o.date, o.patch, me.id);
          break;
        case "addMatch":
          await repos.swipes.addMatch({ ...o.row, householdId: household.id });
          break;
        case "updateMatch":
          await repos.swipes.updateMatch(o.id, o.patch);
          break;
        case "addCookLog":
          await repos.plan.addCookLog({ ...o.row, householdId: household.id });
          break;
      }
    }
  }

  /** Regenerate prep tasks after any plan change (completion state is kept). */
  async function syncPrepTasks() {
    const { me, household } = requireCtx();
    const { repos } = ctx();
    const [items, existing, recipes, members] = await Promise.all([
      repos.plan.listItems(household.id),
      repos.prep.list(household.id),
      repos.recipes.list(household.id),
      repos.households.listMembers(household.id),
    ]);
    const today = toIsoDate(now());
    const relevant = items.filter((i) => i.date >= addDays(today, -2));
    const drafts = generatePrepTasks({
      householdId: household.id,
      items: relevant,
      recipesById: recipesMap(recipes),
      members,
      existing,
      dinnerTime: household.dinnerTime,
      createdBy: me.id,
    });
    await repos.prep.replaceAll(household.id, drafts);
  }

  async function planChange(ops: plan.PlanOp[], activity?: [ActivityType, Activity["data"]]) {
    if (ops.length === 0) return;
    const before = planState();
    await applyOps(ops);
    const { household } = requireCtx();
    const [after, days] = await Promise.all([ctx().repos.plan.listItems(household.id), ctx().repos.plan.listDays(household.id)]);
    await applyOps(plan.leftoverFollowUps(before.items, after, days));
    await syncPrepTasks();
    if (activity) await log(activity[0], activity[1]);
  }

  /** Take cooked dishes' amounts out of the measured pantry. */
  async function usePantry(cooked: Recipe[]) {
    const { household } = requireCtx();
    const start = get().pantry;
    let pantry = start;
    for (const r of cooked) {
      const { update, remove } = consumePantry(pantry, r);
      if (!update.length && !remove.length) continue;
      pantry = pantry.filter((p) => !remove.includes(p.id)).map((p) => update.find((u) => u.id === p.id) ?? p);
    }
    if (pantry === start) return;
    await ctx().repos.shopping.replacePantry(
      household.id,
      pantry.map((p) => ({ householdId: p.householdId, name: p.name, quantity: p.quantity, unit: p.unit, ...(p.status ? { status: p.status } : {}), ...(p.checkedAt ? { checkedAt: p.checkedAt } : {}), createdBy: p.createdBy })),
    );
  }

  /** What an evening's cooked dishes used, for the servings they were cooked for. */
  function cookedNeeds(st: plan.PlanState, cooked: { date: string; recipeId: string }[], session?: CookingSession): Recipe[] {
    const { household, members } = get();
    return cooked.flatMap((c) => {
      const recipe = st.recipesById.get(c.recipeId);
      const item = st.items.find((i) => i.date === c.date && i.recipeId === c.recipeId && i.source !== "leftover");
      if (!recipe || !item) return [];
      const planned = mealPortions(st, household, item, members.length).requested;
      return [recipeNeeds(recipe, session ? sessionServings(session, recipe.id, planned) : planned)];
    });
  }

  /** Past planned evenings become "cooked": rotation memory + pantry use. */
  async function doRollover() {
    const { me, household } = get();
    if (!me || !household) return;
    const st = planState();
    const today = toIsoDate(now());
    const { ops, cooked } = plan.rollover(st, get().cookLog, today, me.id, nowIso());
    if (ops.length === 0) return;
    await applyOps(ops);
    await usePantry(cookedNeeds(st, cooked));
  }

  function startPresence() {
    if (presenceTimer || !platform?.onLeave) return;
    const beat = () => {
      const { me, household, route } = get();
      if (!me || !household) return;
      ctx().bus.publish({ kind: "presence", userId: me.id, householdId: household.id, route, origin: ctx().bus.tabId, at: Date.now() });
      // prune stale presence
      const cutoff = Date.now() - 12_000;
      const pres = get().presence;
      if (Object.values(pres).some((p) => p.at < cutoff)) {
        set({ presence: Object.fromEntries(Object.entries(pres).filter(([, p]) => p.at >= cutoff)) });
      }
    };
    beat();
    presenceTimer = setInterval(beat, 4000);
    platform.onLeave(() => {
      const me = get().me;
      if (me) ctx().bus.publish({ kind: "leave", userId: me.id, origin: ctx().bus.tabId });
    });
  }

  function listenBus() {
    if (unsubscribeBus) return;
    unsubscribeBus = ctx().bus.subscribe((msg) => {
      if (msg.kind === "change") {
        if (get().sync !== "offline") set({ sync: "syncing" });
        void get()
          .refresh()
          .finally(() => {
            if (syncTimer) clearTimeout(syncTimer);
            syncTimer = setTimeout(() => {
              if (get().sync === "syncing") set({ sync: "live" });
            }, 700);
          });
      } else if (msg.kind === "presence") {
        const { household, me } = get();
        if (!household || msg.householdId !== household.id || msg.userId === me?.id) return;
        set((s) => ({ presence: { ...s.presence, [msg.userId]: { userId: msg.userId, route: msg.route, at: msg.at } } }));
      } else if (msg.kind === "leave") {
        set((s) => {
          const next = { ...s.presence };
          delete next[msg.userId];
          return { presence: next };
        });
      }
    });
    const network = platform?.network;
    if (network) {
      const update = () => set({ sync: network.isOnline() ? "live" : "offline", offlineWrites: network.isOnline() ? 0 : get().offlineWrites });
      network.subscribe(update);
      if (!network.isOnline()) set({ sync: "offline" });
    }
  }

  return {
    ...EMPTY,
    status: "booting",
    me: null,
    today: "1970-01-01",
    sync: "live",
    offlineWrites: 0,
    presence: {},
    notice: null,
    route: "/",

    async boot() {
      listenBus();
      await get().refresh();
      await doRollover();
      if (get().household) {
        await syncPrepTasks().catch(() => {});
        await get().refresh();
      }
      startPresence();
    },

    async refresh() {
      const { repos, session } = ctx();
      try {
        const me = await auth.currentUser(repos, session);
        const today = toIsoDate(now());
        if (!me) {
          setSoloCopy(false);
          set({ ...EMPTY, me: null, status: "anon", today });
          return;
        }
        const membership = await repos.households.membershipOf(me.id);
        const household = membership ? await repos.households.get(membership.householdId) : null;
        if (!household) {
          setSoloCopy(false);
          const raw = await repos.recipes.list(null);
          set({ ...EMPTY, me, recipes: raw.map((r) => localizeRecipe(r)), rawRecipes: raw, status: "no-household", today });
          return;
        }
        const hid = household.id;
        const [people, recipes, favorites, planItems, planDays, cookLog, shoppingItems, checks, pantry, pantryAnswers, prepTasks, swipes, matches, activity, importLog, cookingSessions] =
          await Promise.all([
            households.householdPeople(repos, hid),
            repos.recipes.list(hid),
            repos.households.listFavorites(hid),
            repos.plan.listItems(hid),
            repos.plan.listDays(hid),
            repos.plan.listCookLog(hid),
            repos.shopping.listItems(hid),
            repos.shopping.listChecks(hid),
            repos.shopping.listPantry(hid),
            repos.shopping.listPantryAnswers(hid),
            repos.prep.list(hid),
            repos.swipes.listSwipes(hid),
            repos.swipes.listMatches(hid),
            repos.activity.list(hid, 200),
            repos.imports.list(hid),
            repos.cooking.list(hid),
          ]);
        setSoloCopy(livesAlone(household, people.members));
        const rawById = new Map(recipes.map((r) => [r.id, r]));
        // Planned meals whose recipe no longer exists show "Tarif kaldırıldı" instead of vanishing.
        const removed = removedRecipes(
          recipes,
          [...planItems.map((p) => p.recipeId), ...matches.map((m) => m.recipeId), ...cookLog.map((c) => c.recipeId)],
          tx("recipe.removed"),
          SEED_TIMESTAMP,
        );
        set({
          me,
          household,
          members: people.members,
          people: people.users,
          recipes: [...recipes.map((r) => localizeRecipe(r)), ...removed],
          rawRecipes: recipes,
          favorites,
          planItems,
          planDays,
          cookLog,
          shoppingItems,
          checks,
          pantry,
          pantryAnswers,
          prepTasks: prepTasks.map((task) => localizeTask(task, rawById.get(task.recipeId))),
          swipes,
          matches,
          activity,
          importLog,
          cookingSessions,
          status: "ready",
          today,
        });
      } catch (e) {
        const text = e instanceof StorageError ? STORAGE_ERROR_MESSAGE[e.code] : messageOf(e);
        set({ notice: { kind: "error", text } });
        if (get().status === "booting") set({ status: "anon" });
      }
    },

    setRoute(route) {
      set({ route });
    },
    dismissNotice() {
      set({ notice: null });
    },
    setNotice(n) {
      set({ notice: n });
    },

    // ───────── auth ─────────
    async signUp(input) {
      const u = await run(() => auth.signUp(ctx().repos, ctx().session, input), { rethrow: true });
      startPresence();
      return u;
    },
    async startAsGuest() {
      const u = await run(() => auth.startAsGuest(ctx().repos, ctx().session), { rethrow: true });
      startPresence();
      return u;
    },
    async logIn(input) {
      const u = await run(() => auth.logIn(ctx().repos, ctx().session, input), { rethrow: true });
      await doRollover();
      startPresence();
      return u;
    },
    logOut() {
      const me = get().me;
      if (me) ctx().bus.publish({ kind: "leave", userId: me.id, origin: ctx().bus.tabId });
      auth.logOut(ctx().session);
      set({ ...EMPTY, me: null, status: "anon", presence: {} });
    },
    async deleteAccount() {
      const me = get().me;
      if (!me) return;
      await run(() => ctx().repos.deleteAccount(me.id), { refresh: false, rethrow: true });
      if (suggestions()?.getConsent() === "yes") void suggestions()!.setConsent(false);
      get().logOut();
    },
    async updateProfile(patch) {
      const me = get().me;
      if (!me) return;
      await run(() => ctx().repos.auth.updateUser(me.id, patch));
    },

    // ───────── household ─────────
    async lookupInvite(code) {
      const { repos } = ctx();
      const look = await households.lookupInvite(repos, code, get().me?.id ?? null);
      if (look.kind !== "ok") return look;
      const [favs, recipes] = await Promise.all([
        repos.households.listFavorites(look.household.id),
        repos.recipes.list(look.household.id),
      ]);
      const byId = recipesMap(recipes);
      return {
        kind: "ok",
        household: look.household,
        owner: look.owner,
        memberCount: look.members.length,
        favorites: favs.map((f) => byId.get(f.recipeId)).filter((r): r is Recipe => !!r),
      };
    },
    async createHousehold() {
      const me = get().me;
      if (!me) throw new AppError("anon", tx("errors.signInFirst"));
      return run(() => households.createHousehold(ctx().repos, me), { rethrow: true });
    },
    async joinHousehold(code) {
      const me = get().me;
      if (!me) throw new AppError("anon", tx("errors.signInFirst"));
      const h = await run(() => households.joinHousehold(ctx().repos, me, code), { rethrow: true });
      await syncPrepTasks().catch(() => {});
      await get().refresh();
      return h;
    },
    async leaveHousehold() {
      const me = get().me;
      if (!me) return;
      await run(() => households.leaveHousehold(ctx().repos, me));
    },
    async setDinnerTime(time) {
      const { household } = requireCtx();
      await run(async () => {
        await ctx().repos.households.update(household.id, { dinnerTime: time });
        await get().refresh();
        await syncPrepTasks();
      });
    },
    async completeOnboarding() {
      const me = get().me;
      if (!me || me.onboarded) return;
      await run(() => ctx().repos.auth.updateUser(me.id, { onboarded: true }));
    },

    // ───────── favorites ─────────
    async setFavorites(recipeIds) {
      const { me, household } = requireCtx();
      await run(async () => {
        const current = await ctx().repos.households.listFavorites(household.id);
        const want = new Set(recipeIds);
        for (const f of current) if (!want.has(f.recipeId)) await ctx().repos.households.removeFavorite(f.id);
        const have = new Set(current.map((f) => f.recipeId));
        for (const id of recipeIds) {
          if (!have.has(id)) await ctx().repos.households.addFavorite({ householdId: household.id, recipeId: id, createdBy: me.id });
        }
      });
    },
    async toggleFavorite(recipeId) {
      const { me, household } = requireCtx();
      await run(async () => {
        const f = get().favorites.find((x) => x.recipeId === recipeId);
        if (f) await ctx().repos.households.removeFavorite(f.id);
        else await ctx().repos.households.addFavorite({ householdId: household.id, recipeId, createdBy: me.id });
      });
    },
    async addStubRecipe(name) {
      const { me, household } = requireCtx();
      const clean = name.trim();
      return run(async () => {
        const existing = get().recipes.find((r) => r.name.toLocaleLowerCase("tr") === clean.toLocaleLowerCase("tr"));
        if (existing) return existing;
        return ctx().repos.recipes.create({
          householdId: household.id,
          name: clean.charAt(0).toLocaleUpperCase("tr") + clean.slice(1),
          course: "ana",
          prepMinutes: 0,
          cookMinutes: 0,
          servings: 4,
          tags: [],
          ingredients: [],
          prepItems: [],
          steps: [],
          leftoverPolicy: "none",
          leftoverDays: 2,
          freezerItem: null,
          stub: true,
          lang: getLocale(),
          createdBy: me.id,
        });
      });
    },

    // ───────── plan ─────────
    async addToPlan(args) {
      const { me } = requireCtx();
      await run(() =>
        planChange(plan.addToPlan(planState(), { ...args, by: me.id }), ["plan.added", { recipeId: args.recipeId, date: args.date }]),
      );
    },
    async removeFromPlan(itemId) {
      const { me } = requireCtx();
      const it = get().planItems.find((i) => i.id === itemId);
      await run(() =>
        planChange(plan.removeFromPlan(planState(), itemId, me.id), ["plan.removed", { recipeId: it?.recipeId ?? null, date: it?.date ?? null }]),
      );
    },
    async moveItem(itemId, toDate, toSlot) {
      const { me } = requireCtx();
      const it = get().planItems.find((i) => i.id === itemId);
      await run(() =>
        planChange(plan.moveItem(planState(), itemId, toDate, toSlot, me.id), ["plan.moved", { recipeId: it?.recipeId ?? null, date: toDate }]),
      );
    },
    async dropOnDay(args) {
      const { me } = requireCtx();
      const recipe = get().recipes.find((r) => r.id === args.recipeId);
      if (!recipe) return { kind: "invalid" } as const;
      if (args.slot && placement.slotForRecipe(recipe) === null) await get().setRecipeSlot(recipe.id, args.slot);
      const res = placement.dropOnDay(planState(), { date: args.date, recipe, origin: args.origin, matchId: args.matchId, slot: args.slot, by: me.id });
      if (res.kind === "placed") await run(() => planChange(res.ops, ["plan.added", { recipeId: recipe.id, date: args.date }]));
      return res;
    },
    async moveToDay(itemId, date) {
      const { me } = requireCtx();
      const it = get().planItems.find((i) => i.id === itemId);
      const res = placement.moveToDay(planState(), { itemId, date, by: me.id });
      if (res.kind === "placed") await run(() => planChange(res.ops, ["plan.moved", { recipeId: it?.recipeId ?? null, date }]));
      return res;
    },
    async setRecipeSlot(recipeId, slot) {
      const raw = get().rawRecipes.find((r) => r.id === recipeId);
      // Built-in recipes always have a category; only a household's own recipe can be without one.
      if (!raw || raw.householdId === null) return;
      await run(async () => {
        await ctx().repos.recipes.update(recipeId, { category: placement.SLOT_CATEGORY[slot], ...(raw.stub ? { course: placement.SLOT_COURSE[slot] } : {}) });
        await log("recipe.updated", { recipeId });
      });
    },
    async ateOut(date) {
      const { me } = requireCtx();
      await run(() => planChange(plan.markAteOut(planState(), date, me.id), ["plan.ateOut", { date }]));
    },
    async clearAteOut(date) {
      await run(() => planChange(plan.clearAteOut(date)));
    },
    async sendBackToMatches(date) {
      const { me } = requireCtx();
      await run(() => planChange(plan.sendBackToMatches(planState(), date, me.id), ["plan.changed", { date }]));
    },
    async moveToTomorrow(date) {
      const { me } = requireCtx();
      await run(() => planChange(plan.moveDayToTomorrow(planState(), date, me.id), ["plan.changed", { date }]));
    },
    async approve(date) {
      const { me } = requireCtx();
      await run(async () => {
        await applyOps(plan.approve(planState(), date, me.id));
        await log("plan.approved", { date });
      });
    },
    async setLeftoverChoice(date, choice) {
      const { me } = requireCtx();
      const recipeId = leftoverSource(menuFor(get().planItems, date))?.recipeId ?? null;
      await run(async () => {
        await applyOps(plan.setLeftoverChoice(date, choice, me.id));
        await log("leftover.set", { date, recipeId, choice });
      });
    },
    async placeLeftover({ fromDate, recipeId, toDate, slot }) {
      const { me } = requireCtx();
      const r = get().recipes.find((x) => x.id === recipeId);
      const target = slot ?? (r ? placement.slotForRecipe(r) : null) ?? "ana";
      await run(() =>
        planChange(plan.placeLeftover(planState(), { fromDate, recipeId, toDate, slot: target, by: me.id }), [
          "plan.added",
          { recipeId, date: toDate, leftover: 1 },
        ]),
      );
    },
    async setLunchAtHome(setting) {
      const { household } = requireCtx();
      await run(() => ctx().repos.households.update(household.id, { lunchAtHome: setting.lunchAtHome, lunchDays: [...setting.lunchDays].sort() }));
    },
    async setAlcoholFreeSubstitutes(on) {
      const { household } = requireCtx();
      await run(() => ctx().repos.households.update(household.id, { alcoholFreeSubstitutes: on }));
    },

    async setHouseholdSize(size) {
      const { household } = requireCtx();
      await run(async () => {
        const members = await ctx().repos.households.listMembers(household.id);
        await ctx().repos.households.update(household.id, { householdSize: clampHouseholdSize(size, members.length) });
      });
    },
    async setEaters(date, eaters) {
      const { household } = requireCtx();
      await run(async () => {
        const n = Math.min(MAX_EATERS, Math.max(1, Math.round(eaters)));
        const st = planState();
        const members = get().members.length;
        const ops = plan.setEaters(date, n, householdSizeOf(household, members));
        await applyOps(ops);
        const session = get().cookingSessions.find((c) => c.key === date && c.finishedAt === null);
        if (!session) return;
        const after = { ...st, days: await ctx().repos.plan.listDays(household.id) };
        const dishes = st.items
          .filter((i) => i.date === date && i.source !== "leftover" && session.recipeIds.includes(i.recipeId))
          .map((i) => ({ recipeId: i.recipeId, servings: mealPortions(after, household, i, members).requested, was: mealPortions(st, household, i, members).requested }));
        await ctx().repos.cooking.update(session.id, { portions: changeSessionServings(session, dishes) });
      });
    },
    async setCookingEaters(sessionId, eaters) {
      await run(async () => {
        const session = get().cookingSessions.find((c) => c.id === sessionId);
        if (!session) return;
        const n = Math.min(MAX_EATERS, Math.max(1, Math.round(eaters)));
        const was = session.eaters ?? householdSizeOf(get().household, get().members.length);
        await ctx().repos.cooking.update(sessionId, { eaters: n, portions: changeSessionServings(session, session.recipeIds.map((recipeId) => ({ recipeId, servings: n, was }))) });
      });
    },
    async keepForTomorrow(itemId, on) {
      const { me, household } = requireCtx();
      const portions = householdSizeOf(household, get().members.length);
      await run(() => planChange(plan.keepForTomorrow(planState(), { itemId, on, portions, by: me.id })));
    },

    // ───────── swipes ─────────
    async swipe(recipeId, date, slot, decision) {
      const { me, household } = requireCtx();
      return run(async () => {
        const { repos } = ctx();
        await repos.swipes.addSwipe({ householdId: household.id, userId: me.id, recipeId, date, slot, decision, createdBy: me.id });
        if (decision !== "like") return null;
        const swipes = await repos.swipes.listSwipes(household.id);
        const memberIds = get().members.map((m) => m.userId);
        if (!isMatch(swipes, recipeId, date, slot, memberIds)) return null;
        const matches = await repos.swipes.listMatches(household.id);
        const existing = matches.find((m) => m.recipeId === recipeId && m.date === date && m.slot === slot);
        if (existing) return existing;
        const m = await repos.swipes.addMatch({
          householdId: household.id,
          recipeId,
          date,
          slot,
          status: "open",
          placedDate: null,
          returnedFrom: null,
          createdBy: me.id,
        });
        await log("match.made", { recipeId, date });
        return m;
      });
    },

    // ───────── shopping ─────────
    async toggleCheck(row) {
      const { me, household } = requireCtx();
      await run(async () => {
        if (row.checkedBy) await ctx().repos.shopping.uncheck(household.id, row.key);
        else {
          const amounts = row.amounts && !row.manualItemId ? { amounts: rowNeed({ amounts: row.amounts, bought: row.bought }) } : {};
          await ctx().repos.shopping.check({ householdId: household.id, itemKey: row.key, ...amounts, checkedBy: me.id, createdBy: me.id });
          await log("shopping.checked", { itemName: row.name });
        }
      });
    },
    async addManualItem(input) {
      const { me, household } = requireCtx();
      const name = normalizeIngredientName(input.name);
      if (!name) throw new AppError("invalid", tx("errors.itemName"));
      const entry = catalogEntry(name);
      await run(async () => {
        await ctx().repos.shopping.addItem({
          householdId: household.id,
          name,
          quantity: input.quantity,
          unit: input.unit,
          side: input.side ?? entry?.side ?? "market",
          aisle: input.aisle ?? entry?.aisle ?? "Diğer",
          forRecipeId: input.forRecipeId ?? null,
          createdBy: me.id,
        });
        await log("shopping.added", { itemName: name });
      });
    },
    async removeManualItem(id) {
      await run(() => ctx().repos.shopping.removeItem(id));
    },
    async finishShopping() {
      const { me, household } = requireCtx();
      return run(async () => {
        const rows = selectList(get());
        const f = planFinish(rows);
        if (f.boughtCount === 0) return 0;
        await ctx().repos.shopping.addPantry(f.pantryAdds.map((p) => ({ ...p, householdId: household.id, createdBy: me.id })));
        for (const id of f.manualToRemove) await ctx().repos.shopping.removeItem(id);
        await ctx().repos.shopping.clearChecks(household.id);
        await log("shopping.finished", { count: f.boughtCount });
        return f.boughtCount;
      });
    },
    async markHave(name) {
      const { me, household } = requireCtx();
      await run(async () => {
        if (get().pantry.some((p) => p.name === name && p.quantity === null)) return;
        await ctx().repos.shopping.addPantry([{ householdId: household.id, name, quantity: null, unit: null, createdBy: me.id }]);
      });
    },
    async addPantryItems(items) {
      const { me, household } = requireCtx();
      return run(async () => {
        const repos = ctx().repos;
        const at = nowIso();
        let added = 0;
        const seen = new Set<string>();
        for (const raw of items) {
          const name = normalizeIngredientName(raw.name);
          if (!name || seen.has(name)) continue;
          seen.add(name);
          const existing = get().pantry.find((p) => p.name === name);
          if (existing) {
            if (raw.quantity !== undefined) await repos.shopping.updatePantry(existing.id, { quantity: raw.quantity, unit: raw.unit ?? null, status: "have", checkedAt: at });
            continue;
          }
          await repos.shopping.addPantry([{ householdId: household.id, name, quantity: raw.quantity ?? null, unit: raw.unit ?? null, status: "have", checkedAt: at, createdBy: me.id }]);
          added++;
        }
        return added;
      });
    },
    async updatePantryItem(id, patch) {
      await run(async () => {
        const clean = { ...patch, ...(patch.name !== undefined ? { name: normalizeIngredientName(patch.name) } : {}), checkedAt: nowIso() };
        if (clean.name === "") throw new AppError("invalid", tx("errors.itemName"));
        await ctx().repos.shopping.updatePantry(id, clean);
      });
    },
    async removePantryItem(id) {
      await run(() => ctx().repos.shopping.removePantry(id));
    },
    async answerPantryCheck(answerKey, marks) {
      const { me, household } = requireCtx();
      await run(async () => {
        const repos = ctx().repos;
        const at = nowIso();
        for (const [name, mark] of Object.entries(marks)) {
          const rows = get().pantry.filter((p) => p.name === name);
          if (mark === "none") {
            for (const p of rows) await repos.shopping.removePantry(p.id);
            continue;
          }
          if (rows.length === 0) await repos.shopping.addPantry([{ householdId: household.id, name, quantity: null, unit: null, status: mark, checkedAt: at, createdBy: me.id }]);
          else for (const p of rows) await repos.shopping.updatePantry(p.id, { status: mark, checkedAt: at });
        }
        await repos.shopping.addPantryAnswer({ householdId: household.id, key: answerKey, answeredAt: at, createdBy: me.id });
      });
    },
    async unmarkHave(name) {
      await run(async () => {
        for (const p of get().pantry.filter((x) => x.name === name)) await ctx().repos.shopping.removePantry(p.id);
      });
    },

    // ───────── prep ─────────
    async completeTask(id) {
      const { me } = requireCtx();
      const t = get().prepTasks.find((x) => x.id === id);
      await run(async () => {
        await ctx().repos.prep.update(id, { status: "done", doneBy: me.id, doneAt: nowIso() });
        await log("prep.done", { label: t?.label ?? "", recipeId: t?.recipeId ?? null });
      });
    },
    async undoTask(id) {
      await run(() => ctx().repos.prep.update(id, { status: "pending", doneBy: null, doneAt: null }));
    },

    // ───────── recipes ─────────
    async createRecipe(input, opts) {
      const { me, household } = requireCtx();
      return run(async () => {
        const r = await ctx().repos.recipes.create({ lang: getLocale(), ...input, householdId: household.id, createdBy: me.id, stub: false });
        await log(opts?.imported ? "recipe.imported" : "recipe.created", { recipeId: r.id, platform: input.sourcePlatform ?? null });
        return r;
      }).then((r) => {
        // Suggesting it for the catalog (only with permission) never holds up or fails the save.
        if (r) void suggestions()?.recipeSaved(r);
        return r;
      });
    },
    async logImport(entry) {
      const { me, household } = requireCtx();
      await run(() => ctx().repos.imports.add({ householdId: household.id, platform: entry.platform, provider: entry.provider, createdBy: me.id }));
    },
    async saveTranslation(id, locale, translation) {
      const raw = get().rawRecipes.find((r) => r.id === id);
      if (!raw || raw.householdId === null) return;
      await run(async () => {
        await ctx().repos.recipes.update(id, { translations: { ...raw.translations, [locale]: translation } });
        await log("recipe.updated", { recipeId: id });
      });
    },
    async updateRecipe(id, input) {
      return run(async () => {
        const r = await ctx().repos.recipes.update(id, { ...input, stub: false });
        await log("recipe.updated", { recipeId: id });
        await syncPrepTasks();
        return r;
      });
    },
    async deleteRecipe(id) {
      await run(async () => {
        await ctx().repos.recipes.remove(id);
        await syncPrepTasks();
      });
    },

    // ───────── cooking ─────────
    async startCooking(key, recipeIds, opts = {}) {
      const { me, household } = requireCtx();
      return run(async () => {
        const repos = ctx().repos;
        const sessions = (await repos.cooking.list(household.id)).filter((c) => c.key === key);
        const open = sessions.find((c) => c.finishedAt === null);
        if (open) {
          // The menu may have changed since: keep positions, refresh the dish list.
          const patch: Partial<CookingSession> = {};
          if (open.recipeIds.join() !== recipeIds.join()) Object.assign(patch, { recipeIds, dishIndex: Math.min(open.dishIndex, Math.max(0, recipeIds.length - 1)) });
          if (opts.skipPrep && open.phase === "prep") patch.phase = "steps";
          return Object.keys(patch).length ? repos.cooking.update(open.id, patch) : open;
        }
        const recent = sessions.find((c) => c.finishedAt && now().getTime() - Date.parse(c.finishedAt) < 6 * 3600_000);
        if (recent) return recent;
        for (const old of sessions) await repos.cooking.remove(old.id);
        const created = await repos.cooking.create({
          householdId: household.id,
          key,
          userId: me.id,
          recipeIds,
          phase: opts.skipPrep ? "steps" : "prep",
          dishIndex: 0,
          positions: {},
          checked: [],
          timers: [],
          ...(opts.eaters && parseCookTarget(key).kind === "recipe" ? { eaters: Math.min(MAX_EATERS, Math.max(1, Math.round(opts.eaters))) } : {}),
          finishedAt: null,
          createdBy: me.id,
        });
        const isMenu = /^\d{4}-\d{2}-\d{2}$/.test(key);
        await log("cooking.started", { key, date: isMenu ? key : null, recipeId: isMenu ? null : (recipeIds[0] ?? null) });
        return created;
      });
    },
    async updateCooking(id, patch) {
      await run(() => ctx().repos.cooking.update(id, patch));
    },
    async finishCooking(id) {
      const { me } = requireCtx();
      await run(async () => {
        const session = get().cookingSessions.find((c) => c.id === id);
        if (!session) return;
        await ctx().repos.cooking.update(id, { phase: "done", finishedAt: nowIso(), timers: session.timers.map((t) => ({ ...t, dismissed: true })) });
        if (/^\d{4}-\d{2}-\d{2}$/.test(session.key)) {
          const st = planState();
          const { ops, cooked } = plan.markCooked(st, get().cookLog, session.key, me.id, nowIso());
          await applyOps(ops);
          await usePantry(cookedNeeds(st, cooked, session));
        }
        await log("cooking.finished", { key: session.key, date: /^\d{4}-\d{2}-\d{2}$/.test(session.key) ? session.key : null, recipeId: session.recipeIds.length === 1 ? session.recipeIds[0] : null });
      });
    },

    // ───────── data ─────────
    async loadDemo() {
      await run(async () => {
        const userId = await seedDemo(ctx().repos, toIsoDate(now()));
        ctx().session.set(userId);
      });
      await syncPrepTasksSafe();
      await markDemoTasks();
      await get().refresh();
    },
    async exportJson() {
      const dump = await ctx().repos.exportAll();
      const scrubbed = {
        ...dump,
        users: (dump.users as User[]).map((u) => ({ ...u, passwordHash: "[gizli]", passwordSalt: "[gizli]" })),
      };
      return JSON.stringify({ app: "aksama-ne-var", exportedAt: nowIso(), data: scrubbed }, null, 2);
    },
    async resetAll() {
      await run(async () => {
        await ctx().repos.resetAll();
        ctx().session.clear();
      });
      set({ ...EMPTY, me: null, status: "anon", presence: {} });
    },
  };

  async function syncPrepTasksSafe() {
    try {
      await get().refresh();
      await syncPrepTasks();
    } catch {
      // ignore: demo still usable without tasks
    }
  }

  /** Demo: the morning freezer task is already done by Ali at 09:12, like the design. */
  async function markDemoTasks() {
    const { household, people } = get();
    if (!household) return;
    const today = toIsoDate(now());
    const tasks = await ctx().repos.prep.list(household.id);
    const ali = people[0];
    const kiyma = tasks.find((t) => t.date === today && t.label === "Kıymayı buzluktan çıkar");
    const doneAt = new Date(now());
    doneAt.setHours(9, 12, 0, 0);
    if (kiyma && ali && now().getTime() >= doneAt.getTime()) {
      await ctx().repos.prep.update(kiyma.id, { status: "done", doneBy: ali.id, doneAt: doneAt.toISOString() });
    }
  }
});

// ───────────────────────── selectors ─────────────────────────

const recipeMapCache = new WeakMap<Recipe[], Map<string, Recipe>>();
const browsableCache = new WeakMap<Recipe[], Recipe[]>();
/** Recipes to browse and pick from: everything except "Tarif kaldırıldı" placeholders. */
export function browsableRecipes(s: Pick<AppState, "recipes">): Recipe[] {
  let hit = browsableCache.get(s.recipes);
  if (!hit) {
    hit = s.recipes.some((r) => r.removed) ? s.recipes.filter((r) => !r.removed) : s.recipes;
    browsableCache.set(s.recipes, hit);
  }
  return hit;
}

export function recipesMap(recipes: Recipe[]): Map<string, Recipe> {
  let m = recipeMapCache.get(recipes);
  if (!m) {
    m = new Map(recipes.map((r) => [r.id, r]));
    recipeMapCache.set(recipes, m);
  }
  return m;
}

export function usersMap(people: User[]): Map<string, User> {
  return new Map(people.map((u) => [u.id, u]));
}

type ListSource = Pick<AppState, "planItems" | "planDays" | "matches" | "recipes" | "today"> & Partial<Pick<AppState, "household" | "members">>;

/**
 * Recipes whose ingredients feed this week's list (planned + recently returned matches), with exact
 * amounts for the people each one is planned for.
 */
export function listSourceRecipes(s: ListSource): Recipe[] {
  const byId = recipesMap(s.recipes);
  const window = new Set(listWindow(s.today));
  const out: Recipe[] = [];
  const st: plan.PlanState = { items: s.planItems, days: s.planDays, matches: s.matches, recipesById: byId };
  const household = s.household ?? null;
  const members = s.members?.length ?? 1;
  // Leftover items are already cooked: nothing to buy for them.
  const items = s.planItems
    .filter((i) => i.source !== "leftover" && window.has(i.date) && s.planDays.find((d) => d.date === i.date)?.status !== "ate-out")
    .sort((a, b) => a.date.localeCompare(b.date) || slotOrder(a.slot) - slotOrder(b.slot));
  for (const i of items) {
    const r = plannedNeeds(st, household, i, members);
    if (r) out.push(r);
  }
  const weekAgo = addDays(s.today, -7);
  for (const m of s.matches) {
    if (m.status === "returned" && m.returnedFrom && m.returnedFrom >= weekAgo) {
      const r = byId.get(m.recipeId);
      if (r) out.push(recipeNeeds(r, householdSizeOf(household, members)));
    }
  }
  return out;
}

function slotOrder(s: Slot) {
  return ["corba", "ana", "yaninda", "salata", "tatli"].indexOf(s);
}

const listCache = new WeakMap<object, ListRow[]>();
export function selectList(s: AppState): ListRow[] {
  const key = s.planItems;
  const hit = listCache.get(key);
  if (hit && (hit as ListRow[] & { __deps?: unknown[] }).__deps?.every((d, i) => d === listDeps(s)[i])) return hit;
  const rows = generateList({
    planned: listSourceRecipes(s),
    pantry: s.pantry,
    manualItems: s.shoppingItems,
    checks: s.checks,
    recipesById: recipesMap(s.recipes),
    alcoholFree: s.household?.alcoholFreeSubstitutes === true,
  });
  // Display names in the current language; rows still merge and check by the stored name.
  for (const r of rows) {
    const label = ingredientLabel(r.name);
    if (label !== r.name) r.label = label;
  }
  (rows as ListRow[] & { __deps?: unknown[] }).__deps = listDeps(s);
  listCache.set(key, rows);
  return rows;
}
function listDeps(s: AppState): unknown[] {
  return [s.planItems, s.planDays, s.matches, s.recipes, s.pantry, s.shoppingItems, s.checks, s.today, getLocale(), s.household, s.members.length];
}

export function slugForRecipe(name: string) {
  return slugify(name);
}
