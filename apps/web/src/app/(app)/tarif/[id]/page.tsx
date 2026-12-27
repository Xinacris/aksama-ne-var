"use client";

import { intlTag, t as tr } from "@anv/core/i18n";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Loading } from "@/components/Guard";
import { sourceCredit } from "@/components/ImportSourceCard";
import { TranslateAction } from "@/components/TranslateAction";
import { IconCheck, IconChevronLeft, IconImport, IconMore } from "@/components/icons";
import { Button, ButtonLink } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/Chip";
import { NutritionLine } from "@/components/Nutrition";
import { StepNotes } from "@/components/StepNotes";
import { ServingsStepper } from "@/components/ui/ServingsStepper";
import { KeepForTomorrow } from "@/components/EveningPortions";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState, PhotoPlaceholder } from "@/components/ui/Misc";
import { DayPicker, RecipePicker } from "@/components/week/Dialogs";
import dialogStyles from "@/components/week/Dialogs.module.css";
import { useWeek } from "@/components/week/useWeek";
import { COURSE_LABEL, SLOTS, SLOT_SHORT, type Ingredient, type Recipe, type Slot } from "@anv/core/data/models";
import { clockTime, dayMonth, dayName, formatDuration, toIsoDate } from "@anv/core/domain/dates";
import { menuFor, menuItems, menuTitle } from "@anv/core/domain/plan";
import { eveningMinutes, recipePortions } from "@anv/core/domain/cookingView";
import { MAX_EATERS, minServingsNote } from "@anv/core/domain/portions";
import type { ScaledIngredient } from "@anv/core/domain/scaling";
import { eveningLeftover, policyMeta } from "@anv/core/domain/leftovers";
import { dishInSentence, offsetLabel } from "@anv/core/domain/prep";
import { daysSinceCooked, lastCookedMap, rotationLabel } from "@anv/core/domain/rotation";
import { formatIngredientQuantity, ingredientStatus, recipeLabel } from "@anv/core/domain/shopping";
import { usePeople } from "@/hooks/usePeople";
import { dative, lowerFirst } from "@anv/core/lib/text";
import { recipesMap, selectList, useApp } from "@/store/app";
import s from "./page.module.css";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function TarifInner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const st = useApp();
  const { today, recipes, planItems, planDays, prepTasks, household, cookLog, pantry, favorites } = st;
  const { byId: personById, people } = usePeople();
  const rows = useMemo(() => selectList(st), [st]);
  const byId = recipesMap(recipes);
  const plain = byId.get(id);
  const rawRecipe = st.rawRecipes.find((r) => r.id === id);
  const gunParam = params.get("gun");
  const gun = gunParam === "today" ? today : gunParam && ISO.test(gunParam) ? gunParam : null;
  const completeTask = useApp((x) => x.completeTask);
  const undoTask = useApp((x) => x.undoTask);
  const addManualItem = useApp((x) => x.addManualItem);
  const markHave = useApp((x) => x.markHave);
  const unmarkHave = useApp((x) => x.unmarkHave);
  const setEaters = useApp((x) => x.setEaters);
  const toggleFavorite = useApp((x) => x.toggleFavorite);
  const deleteRecipe = useApp((x) => x.deleteRecipe);
  const [servings, setServings] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [replace, setReplace] = useState<{ date: string; slot: Slot } | null>(null);
  const [place, setPlace] = useState<{ recipe: Recipe } | null>(null);
  const week = useWeek(0);

  if (!plain) {
    return (
      <main className={s.page}>
        <div className={s.bar}>
          <Link href="/tarifler" className={s.back}>
            <IconChevronLeft size={20} />
            {tr("tarif.back")}
          </Link>
        </div>
        <div style={{ padding: "16px" }}>
          <EmptyState
            title={tr("tarif.notFound")}
            text={tr("tarif.notFoundText")}
            actions={
              <ButtonLink href="/tarifler" size="sm">
                {tr("edit.toRecipes")}
              </ButtonLink>
            }
          />
        </div>
      </main>
    );
  }

  const menu = gun ? menuFor(planItems, gun) : {};
  const items = menuItems(menu);
  const inMenu = items.some((i) => i.recipeId === plain.id);
  const ctx = gun && inMenu ? gun : null;
  const portions = recipePortions(st, plain, ctx, servings);
  const recipe = portions.recipe;
  const minNote = minServingsNote(recipe.portions, recipe);
  const changeServings = (n: number) => (portions.date ? void setEaters(portions.date, n) : setServings(n));
  const mySlot = ctx ? SLOTS.find((sl) => menu[sl]?.recipeId === recipe.id) ?? null : null;
  const evening = ctx && household ? eveningLeftover({ items: planItems, days: planDays, matches: [], recipesById: byId }, household, ctx, people.length, today) : null;
  const last = lastCookedMap(cookLog);
  const solo = people.length < 2;
  const isFav = favorites.some((f) => f.recipeId === recipe.id);
  const custom = recipe.householdId !== null;

  const backHref = ctx ? (ctx === today ? "/bugun" : "/hafta") : "/tarifler";
  const backLabel = ctx ? (ctx === today ? tr("tarif.backToday") : tr("tarif.backWeek")) : tr("tarif.back");
  const eyebrow = ctx ? (ctx === today ? tr("tarif.tonightMenu") : tr("tarif.dayMenu", { day: dayName(ctx) })) : COURSE_LABEL[recipe.course];
  const title = ctx ? menuTitle(menu, byId) : recipe.name;
  const recipeMinutes = recipe.prepMinutes + recipe.cookMinutes;
  const metaParts = ctx
    ? [
        tr("tarif.parts", { count: items.length }),
        tr("tarif.about", { time: formatDuration(eveningMinutes(st, ctx)) }),
        `${tr("tarif.serves", { n: recipe.servings })}${evening?.outcome.kind === "lunch" ? tr("tarif.lastsTomorrow") : evening?.outcome.kind === "fridge" ? tr("tarif.leftoverFridge") : ""}`,
      ]
    : [
        recipe.stub ? tr("tarifler.pendingDetails") : recipe.timeNote ?? formatDuration(recipeMinutes),
        recipe.waitMinutes ? tr("tarif.plusWait", { time: formatDuration(recipe.waitMinutes) }) : null,
        tr("tarif.serves", { n: recipe.servings }),
        policyMeta(recipe),
      ];
  const rotation = rotationLabel(daysSinceCooked(recipe.id, last, today), solo);

  // Prep timeline: the day's tasks for the whole menu (design shows kıyma, köfte harcı and pilav together).
  const tasks = ctx ? prepTasks.filter((t) => t.date === ctx && items.some((i) => i.recipeId === t.recipeId)).sort((a, b) => a.dueAt.localeCompare(b.dueAt)) : [];
  const nextPending = tasks.find((t) => t.status === "pending");

  // Ingredients: staples collapse into one "Evde var" row like the design ("Kimyon, karabiber, tuz").
  const main = recipe.ingredients.filter((i) => !i.staple || (i.quantity !== null && i.name !== "Tuz"));
  const staples = recipe.ingredients.filter((i) => i.staple && !(i.quantity !== null && i.name !== "Tuz"));
  const freezerTask = ctx ? tasks.find((t) => t.recipeId === recipe.id && t.freezer) : undefined;

  function status(ing: Ingredient): { tone: "olive" | "sand" | "tomato"; label: string; action?: () => void; aria?: string } {
    if (ing.staple) return { tone: "olive", label: tr("tarif.inHome") };
    if (ing.name === recipe!.freezerItem && pantry.some((p) => p.name === ing.name)) {
      return { tone: "olive", label: tr(freezerTask?.status === "done" ? "tarif.thawing" : "tarif.inFreezer") };
    }
    const st2 = ingredientStatus(ing, rows, pantry);
    const shown = ing.label ?? ing.name;
    const name = lowerFirst(shown, intlTag());
    if (st2 === "evde") {
      const removable = pantry.some((p) => p.name === ing.name && p.quantity === null);
      return removable
        ? { tone: "olive", label: tr("tarif.inHome"), action: () => unmarkHave(ing.name), aria: tr("tarif.unmarkHave", { name }) }
        : { tone: "olive", label: tr("tarif.inHome") };
    }
    if (st2 === "listede") return { tone: "sand", label: tr("tarif.onList"), action: () => markHave(ing.name), aria: tr("tarif.markHave", { name }) };
    return {
      tone: "tomato",
      label: tr("tarif.missingAdd"),
      action: () =>
        addManualItem({ name: ing.name, quantity: ing.quantity, unit: ing.unit, side: ing.side, aisle: ing.aisle, forRecipeId: recipe!.id }),
      aria: tr("cook.addNamed", { name }),
    };
  }

  const creator = recipe.createdBy ? personById.get(recipe.createdBy) : undefined;

  return (
    <main className={s.page}>
      <div className={s.bar}>
        <Link href={backHref} className={s.back}>
          <IconChevronLeft size={20} />
          {backLabel}
        </Link>
        <button type="button" className={s.more} aria-label={tr("tarif.more")} onClick={() => setMenuOpen(true)}>
          <IconMore size={20} />
        </button>
      </div>

      <header className={s.header}>
        <span className={s.eyebrow}>{eyebrow}</span>
        <h1 className={s.title}>{title}</h1>
        {recipe.description && <p className={s.description}>{recipe.description}</p>}
        <span className={s.meta}>{metaParts.filter(Boolean).join(" · ")}</span>
        <span className={s.meta}>{rotation}</span>
      </header>

      {ctx && items.length > 1 && (
        <nav aria-label={tr("tarif.menuParts")} className={s.parts}>
          {SLOTS.filter((sl) => menu[sl]).map((sl) => {
            const r = byId.get(menu[sl]!.recipeId);
            if (!r) return null;
            const short = sl === "ana" ? tr("tarif.mainShort") : SLOT_SHORT[sl].toLocaleUpperCase(intlTag());
            return (
              <Link key={sl} href={`/tarif/${r.id}?gun=${ctx}`} className={s.part} aria-current={r.id === recipe.id ? "true" : undefined}>
                <span className={s.partSlot}>{short}</span>
                {recipeLabel(r).replace(/ çorbası$/, "")}
              </Link>
            );
          })}
        </nav>
      )}

      <PhotoPlaceholder dish={recipe.name} recipe={recipe} size={800} height={190} radius={24} className={s.photo} />

      {(recipe.sourceUrl || recipe.source) && (
        <div className={s.source}>
          <span className={s.sourceIcon}>
            <IconImport size={18} />
          </span>
          <span className={s.sourceText}>
            <strong>
              {/* The Kaynak text as the user left it in the form; older imports without one get the derived credit. */}
              {recipe.sourceUrl
                ? recipe.source
                  ? tr("import.credit", { text: recipe.source })
                  : sourceCredit({ platform: recipe.sourcePlatform, author: recipe.sourceAuthor, url: recipe.sourceUrl })
                : recipe.source}
            </strong>
            {creator && (
              <span>
                {tr("tarif.addedBy", { name: creator.name, date: dayMonth(toIsoDate(new Date(recipe.createdAt))) })}
              </span>
            )}
          </span>
          {recipe.sourceUrl && (
            <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer" className={s.sourceLink}>
              {recipe.sourcePlatform === "web" || !recipe.sourcePlatform ? tr("tarif.openPage") : tr("tarif.openVideo")}
            </a>
          )}
          {recipe.writtenRecipeUrl && (
            <a href={recipe.writtenRecipeUrl} target="_blank" rel="noopener noreferrer" className={s.sourceLink}>
              {tr("tarif.written")}
            </a>
          )}
        </div>
      )}

      {rawRecipe && <TranslateAction raw={rawRecipe} />}

      {recipe.stub && (
        <div className={s.stub}>
          <EmptyState
            headingLevel={3}
            title={params.get("yeni") ? tr("tarif.stubSaved") : tr("tarif.stubTitle")}
            text={tr("tarif.stubText")}
            actions={
              <ButtonLink href={`/tarifler/${recipe.id}/duzenle`} size="sm">
                {tr("tarif.addDetails")}
              </ButtonLink>
            }
          />
        </div>
      )}

      {(tasks.length > 0 || (!ctx && recipe.prepItems.length > 0)) && (
        <section aria-labelledby="onhazirlik" className={s.prep}>
          <div className={s.secHead}>
            <h2 id="onhazirlik" className={s.secTitle}>
              {tr("tarif.prep")}
            </h2>
            <span className={s.secNote}>{tr("tarif.dinnerAt", { time: household?.dinnerTime ?? "19:30" })}</span>
          </div>
          <ol className={s.timeline}>
            {ctx
              ? tasks.map((t) => {
                  const done = t.status === "done";
                  const doer = t.doneBy ? personById.get(t.doneBy) : undefined;
                  const assignee = t.assigneeId ? personById.get(t.assigneeId) : undefined;
                  const other = t.recipeId !== recipe.id ? byId.get(t.recipeId) : undefined;
                  const due = clockTime(new Date(t.dueAt));
                  const sub = done
                    ? tr("tarif.didAt", { name: doer?.name ?? tr("tarif.someone"), time: t.doneAt ? clockTime(new Date(t.doneAt)) : "" })
                    : other
                      ? tr("tarif.forDish", { due, dish: dishInSentence(recipeLabel(other)) })
                      : `${due}${assignee && !solo ? tr("tarif.willRemind", { name: assignee.name, nameDat: dative(assignee.name) }) : ""}`;
                  return (
                    <li key={t.id} className={[s.tl, done && s.tlDone, t === nextPending && s.tlNext].filter(Boolean).join(" ")}>
                      <span className={s.tlWhen}>{offsetLabel(t.offset)}</span>
                      <button
                        type="button"
                        className={s.tlDot}
                        style={done ? { background: doer?.color ?? "var(--olive)" } : undefined}
                        aria-pressed={done}
                        aria-label={tr(done ? "tarif.taskDone" : "tarif.taskMark", { label: t.label })}
                        onClick={() => (done ? undoTask(t.id) : completeTask(t.id))}
                      >
                        {done && <IconCheck size={13} strokeWidth={3} />}
                      </button>
                      <span className={s.tlBody}>
                        <span className={s.tlLabel}>{t.label}</span>
                        <span className={s.tlSub}>{sub}</span>
                      </span>
                    </li>
                  );
                })
              : recipe.prepItems.map((p) => (
                  <li key={p.label} className={s.tl}>
                    <span className={s.tlWhen}>{offsetLabel(p.offset)}</span>
                    <span className={s.tlDot} aria-hidden="true" />
                    <span className={s.tlBody}>
                      <span className={s.tlLabel}>{p.label}</span>
                      <span className={s.tlSub}>{tr("tarif.remindOnPlan")}</span>
                    </span>
                  </li>
                ))}
          </ol>
        </section>
      )}

      {recipe.ingredients.length > 0 && (
        <section aria-labelledby="malzemeler" className={s.ingredients}>
          <div className={s.secHead}>
            <h2 id="malzemeler" className={s.secTitle}>
              {tr("tarif.ingredients")}
            </h2>
            <ServingsStepper label={tr("portions.ask")} value={portions.eaters} max={MAX_EATERS} onChange={changeServings} />
          </div>
          {(portions.leftover > 0 || minNote) && (
            <p className={s.portionNote} role="status">
              {[portions.leftover > 0 ? tr("portions.plusLater", { count: portions.leftover }) : null, minNote].filter(Boolean).join(" · ")}
            </p>
          )}
          {portions.keep && <KeepForTomorrow keep={portions.keep} />}
          <ul className={s.ingList}>
            {main.map((ing: ScaledIngredient) => {
              const q = formatIngredientQuantity(ing);
              const stt = status(ing);
              return (
                <li key={ing.name} className={s.ing}>
                  <span className={s.ingText}>
                    {q && <strong>{q}</strong>} {ing.quantity === null ? (ing.label ?? ing.name) : lowerFirst(ing.label ?? ing.name, intlTag())}
                    {ing.note ? ` (${ing.note})` : ""}
                    {ing.tasteHint && <span className={s.ingSub}>{tr("scale.taste")}</span>}
                    {ing.substitute && <span className={s.ingSub}>{ing.substitute.note}</span>}
                  </span>
                  <StatusPill tone={stt.tone} onClick={stt.action} label={stt.aria}>
                    {stt.label}
                  </StatusPill>
                </li>
              );
            })}
            {staples.length > 0 && (
              <li className={s.ing}>
                <span className={s.ingText}>
                  {staples
                    .map((i, idx) => (idx === 0 ? (i.label ?? i.name) : lowerFirst(i.label ?? i.name, intlTag())))
                    .join(", ")}
                </span>
                <StatusPill tone="olive">{tr("tarif.inHome")}</StatusPill>
              </li>
            )}
          </ul>
          <NutritionLine recipe={rawRecipe ?? plain} shown={plain} />
        </section>
      )}

      {recipe.steps.length > 0 && (
        <section aria-labelledby="adimlar" className={s.steps}>
          <h2 id="adimlar" className={s.secTitle}>
            {tr("tarif.method")}
          </h2>
          <ol className={s.stepList}>
            {recipe.steps.map((text, i) => (
              <li key={i} className={s.step}>
                <span className={s.stepNum} aria-hidden="true">
                  {i + 1}
                </span>
                <div className={s.stepText}>
                  <p className={s.stepLine}>{text}</p>
                  <StepNotes view={recipe.stepViews[i]} base={plain.servings} className={s.stepNote} />
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className={s.actions}>
        {recipe.steps.length > 0 && (
          <ButtonLink size="lg" href={ctx ? `/pisir/${ctx}` : `/pisir/${recipe.id}${servings ? `?kisi=${servings}` : ""}`}>
            {ctx && items.length > 1 ? tr("tarif.cookMenu") : tr("bugun.startCooking")}
          </ButtonLink>
        )}
        {ctx && mySlot ? (
          <Button variant="secondary" size="md" onClick={() => setReplace({ date: ctx, slot: mySlot })}>
            {tr("tarif.replacePart")}
          </Button>
        ) : (
          <Button variant="secondary" size="md" onClick={() => setPlace({ recipe })}>
            {tr("place.addToDay")}
          </Button>
        )}
      </div>

      <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} eyebrow={tr("tarif.recipe")} title={recipe.name}>
        <ul className={s.dialogList}>
          <li>
            <button
              type="button"
              className={dialogStyles.option}
              aria-pressed={isFav}
              onClick={async () => {
                await toggleFavorite(recipe.id);
                setMenuOpen(false);
              }}
            >
              {isFav ? tr("tarif.unfav") : tr("tarif.fav")}
            </button>
          </li>
          <li>
            <Link className={dialogStyles.option} href={custom ? `/tarifler/${recipe.id}/duzenle` : `/tarifler/yeni?kopya=${recipe.id}`}>
              <span className={dialogStyles.optionText}>
                {custom ? tr("tarif.edit") : tr("edit.editCopy")}
                {!custom && <span className={dialogStyles.optionSub}>{tr("tarif.copySub")}</span>}
              </span>
            </Link>
          </li>
          {custom && (
            <li>
              {confirmDelete ? (
                <button
                  type="button"
                  className={`${dialogStyles.option} ${dialogStyles.danger}`}
                  onClick={async () => {
                    await deleteRecipe(recipe.id);
                    setMenuOpen(false);
                    router.push("/tarifler");
                  }}
                >
                  <span className={dialogStyles.optionText}>
                    {tr("tarif.confirmDelete")}
                    <span className={dialogStyles.optionSub}>{tr("tarif.deleteSub")}</span>
                  </span>
                </button>
              ) : (
                <button type="button" className={`${dialogStyles.option} ${dialogStyles.danger}`} onClick={() => setConfirmDelete(true)}>
                  {tr("tarif.delete")}
                </button>
              )}
            </li>
          )}
        </ul>
      </Dialog>
      <RecipePicker target={replace} onClose={() => setReplace(null)} matches={week.matches} frequent={week.frequent} />
      <DayPicker target={place} onClose={() => setPlace(null)} />
    </main>
  );
}

export default function TarifPage() {
  return (
    <Suspense fallback={<Loading />}>
      <TarifInner />
    </Suspense>
  );
}
