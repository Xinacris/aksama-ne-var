import { useSuggestConsent } from "@/components/SuggestConsentSheet";
import { Stack } from "expo-router";
import { useState } from "react";
import Constants from "expo-constants";
import { Linking, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { Household } from "@anv/core/data/models";
import { toIsoDate, weekdayName } from "@anv/core/domain/dates";
import { importUsageText } from "@anv/core/domain/import/usage";
import { householdSizeOf, livesAlone, MAX_HOUSEHOLD_SIZE } from "@anv/core/domain/portions";
import { isGuest } from "@anv/core/services/auth";
import { AI_PROVIDER_NAMES } from "@anv/core/lib/devicePrefs";
import { getLocale, listJoin, LOCALES } from "@anv/core/i18n";
import { now } from "@anv/core/lib/clock";
import type { ThemePreference } from "@anv/core/lib/theme";
import { useTimerKind, useTimerSound } from "@/alarm/prefs";
import { askReminderPermission } from "@/reminders/notifications";
import { useReminderSettings } from "@/reminders/prefs";
import { useMobileData } from "@/boot";
import { useAiConsent } from "@/import/aiConsent";
import { PRIVACY_URL, SUPPORT_URL } from "@/links";
import { GuidanceSwitch } from "@/components/Guidance";
import { useShowNutrition } from "@/components/Nutrition";
import { VideoSettings } from "@/components/VideoSettings";
import { ServingsStepper } from "@/components/Portions";
import { usePeople } from "@/hooks/usePeople";
import { useSetLanguage } from "@/i18n";
import { useApp } from "@/store";
import { useTheme } from "@/theme";
import { Button, Card, Chip, Field, Row, Screen, Text } from "@/ui";
import { Avatar } from "@/ui/more";

const THEMES: ThemePreference[] = ["light", "dark", "system"];
const LUNCH: Household["lunchAtHome"][] = ["yes", "no", "some"];
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

/** Ayarlar: profile, household (invite code, dinner time, lunch), language, theme, import usage, sync note, data. */
export default function Settings() {
  const { t } = useTranslation();
  const { preference, setPreference } = useTheme();
  const data = useMobileData();
  const setLanguage = useSetLanguage(data?.store ?? null);
  const st = useApp();
  const [timerSound, setTimerSound] = useTimerSound();
  // Only a choice where the phone has its own alarm for apps (iOS 26+ with AlarmKit in the build).
  const [timerKind, setTimerKind, timerKindChoice] = useTimerKind();
  const [nutrition, setNutrition] = useShowNutrition();
  const [reminders, setReminders] = useReminderSettings();
  const { me, household, members, importLog } = st;
  const { people } = usePeople();
  const [name, setName] = useState(me?.name ?? "");
  const [dinner, setDinner] = useState(household?.dinnerTime ?? "19:30");
  const [confirm, setConfirm] = useState<"leave" | "reset" | "account" | null>(null);
  const size = householdSizeOf(household, members.length);
  const lang = getLocale();
  const guest = isGuest(me);
  const [consent, setConsent] = useAiConsent();
  const [suggesting, setSuggesting] = useSuggestConsent();

  const lunchNote = !household
    ? ""
    : household.lunchAtHome === "yes"
      ? t("ayarlar.lunchYes")
      : household.lunchAtHome === "no"
        ? t("ayarlar.lunchNo")
        : household.lunchDays.length
          ? t("ayarlar.lunchSome", { days: listJoin([...household.lunchDays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => weekdayName(d))) })
          : t("ayarlar.lunchPick");

  return (
    <Screen>
      <Stack.Screen options={{ title: t("ayarlar.title") }} />

      <Card>
        <Text variant="h3">{t("ayarlar.profile")}</Text>
        <Field label={t("auth.yourName")} value={name} onChangeText={setName} />
        <Row>
          <Button
            title={t("ayarlar.save")}
            size="sm"
            onPress={async () => {
              const n = name.trim();
              if (!n) return st.setNotice({ kind: "error", text: t("ayarlar.nameEmpty") });
              await st.updateProfile({ name: n, avatarInitial: n.charAt(0).toLocaleUpperCase("tr") });
              st.setNotice({ kind: "info", text: t("ayarlar.profileSaved") });
            }}
          />
          {/* Without an account there is no way back in, so nothing to log out of. */}
          {!guest && <Button title={t("ayarlar.logOut")} size="sm" variant="secondary" onPress={() => st.logOut()} />}
        </Row>
        <Text variant="small">{guest ? t("ayarlar.guest") : me?.email}</Text>
        {confirm === "account" ? (
          <View style={{ gap: 8 }}>
            <Text variant="bodySmall" accessibilityLiveRegion="polite">{t("ayarlar.deleteAccountText")}</Text>
            <Row>
              <Button
                title={t("ayarlar.deleteAccountYes")}
                size="sm"
                testID="delete-account-yes"
                onPress={async () => {
                  await st.deleteAccount();
                  st.setNotice({ kind: "info", text: t("ayarlar.accountDeleted") });
                }}
              />
              <Button title={t("form.bulk.cancel")} size="sm" variant="secondary" onPress={() => setConfirm(null)} />
            </Row>
          </View>
        ) : (
          <Button title={t(guest ? "ayarlar.deleteAccountGuest" : "ayarlar.deleteAccount")} variant="ghost" size="sm" testID="delete-account" onPress={() => setConfirm("account")} />
        )}
      </Card>

      <Card tone="sand" style={{ borderWidth: 0 }}>
        <Text variant="h3">{t("mobile.sync.title")}</Text>
        <Text variant="bodySmall">{t("mobile.sync.text")}</Text>
      </Card>

      {household && (
        <Card>
          <Text variant="h3">{t("ayarlar.household")}</Text>
          {people.map((p) => (
            <Row key={p.id} style={{ flexWrap: "nowrap" }}>
              <Avatar person={p} size={40} />
              <View style={{ flex: 1 }}>
                <Text weight="bold">
                  {p.name}
                  {p.id === me?.id ? t("ayarlar.you") : ""}
                </Text>
                <Text variant="meta">{members.find((m) => m.userId === p.id)?.role === "owner" ? t("ayarlar.owner") : t("ayarlar.joined")}</Text>
              </View>
            </Row>
          ))}
          {livesAlone(household, members) && <Text variant="small">{t("ayarlar.inviteSolo")}</Text>}
          {people.length < 2 ? <Text selectable weight="semibold">{t("mobile.inviteCode", { code: household.inviteCode })}</Text> : <Text variant="meta">{t("ayarlar.complete")}</Text>}
          <Text variant="label">{t("portions.homeQ")}</Text>
          <ServingsStepper label={t("portions.homeQ")} value={size} min={Math.max(1, members.length)} max={MAX_HOUSEHOLD_SIZE} onChange={(n) => void st.setHouseholdSize(n)} />
          <Text variant="small">{members.length > 1 && size === members.length ? t("portions.homeMin", { count: members.length }) : t("portions.homeSub")}</Text>
          <Row style={{ flexWrap: "nowrap", alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}>
              <Field label={t("ayarlar.dinnerTime")} value={dinner} onChangeText={setDinner} keyboardType="numbers-and-punctuation" placeholder="19:30" />
            </View>
            <Button
              title={t("ayarlar.saveTime")}
              size="sm"
              variant="soft"
              onPress={async () => {
                if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(dinner)) return st.setNotice({ kind: "error", text: t("ayarlar.dinnerBad") });
                await st.setDinnerTime(dinner);
                st.setNotice({ kind: "info", text: t("ayarlar.dinnerSaved", { time: dinner }) });
              }}
            />
          </Row>
          <Text variant="label">{t("ayarlar.lunchQ")}</Text>
          <Row>
            {LUNCH.map((v) => (
              <Chip
                key={v}
                label={t(`lunch.${v}`)}
                selected={household.lunchAtHome === v}
                onPress={() => st.setLunchAtHome({ lunchAtHome: v, lunchDays: v === "some" && !household.lunchDays.length ? [6, 0] : household.lunchDays })}
              />
            ))}
          </Row>
          {household.lunchAtHome === "some" && (
            <Row>
              {WEEKDAYS.map((d) => (
                <Chip
                  key={d}
                  tone="olive"
                  label={weekdayName(d, "short")}
                  selected={household.lunchDays.includes(d)}
                  onPress={() =>
                    st.setLunchAtHome({
                      lunchAtHome: "some",
                      lunchDays: household.lunchDays.includes(d) ? household.lunchDays.filter((x) => x !== d) : [...household.lunchDays, d],
                    })
                  }
                />
              ))}
            </Row>
          )}
          <Text variant="small">{lunchNote}</Text>
          <Text variant="label">{t("ayarlar.alcoholFree")}</Text>
          <Row>
            <Chip label={t("ayarlar.on")} selected={household.alcoholFreeSubstitutes === true} onPress={() => void st.setAlcoholFreeSubstitutes(true)} />
            <Chip label={t("ayarlar.off")} selected={household.alcoholFreeSubstitutes !== true} onPress={() => void st.setAlcoholFreeSubstitutes(false)} />
          </Row>
          <Text variant="small">{t("ayarlar.alcoholFreeNote")}</Text>
          {confirm === "leave" ? (
            <View style={{ gap: 8 }}>
              <Text variant="bodySmall">{t("ayarlar.leaveText")}</Text>
              <Row>
                <Button title={t("ayarlar.leaveYes")} size="sm" onPress={() => st.leaveHousehold()} />
                <Button title={t("form.bulk.cancel")} size="sm" variant="secondary" onPress={() => setConfirm(null)} />
              </Row>
            </View>
          ) : (
            <Button title={t("ayarlar.leave")} variant="ghost" size="sm" onPress={() => setConfirm("leave")} />
          )}
        </Card>
      )}

      <Card>
        <Text variant="h3">{t("ayarlar.language")}</Text>
        <Row>
          {LOCALES.map((l) => (
            <Chip key={l} label={t(`language.${l}`)} selected={lang === l} onPress={() => setLanguage(l)} />
          ))}
        </Row>
        <Text variant="small">{t("ayarlar.languageNote")}</Text>
      </Card>

      <Card>
        <Text variant="h3">{t("ayarlar.appearance")}</Text>
        <Row>
          {THEMES.map((v) => (
            <Chip key={v} label={t(`theme.${v}`)} selected={preference === v} onPress={() => setPreference(v)} />
          ))}
        </Row>
        <Text variant="small">{t("ayarlar.themeNote")}</Text>
      </Card>

      <Card>
        <Text variant="h3">{t("ayarlar.cooking")}</Text>
        <OnOff label={t("ayarlar.timerSound")} on={timerSound} onChange={setTimerSound} />
        <Text variant="small">{t("ayarlar.timerSoundNote")}</Text>
        {timerKindChoice && (
          <>
            <Text weight="semibold">{t("ayarlar.timerKind")}</Text>
            <Row>
              <Chip label={t("ayarlar.timerKindPhoneClock")} selected={timerKind === "phoneClock"} onPress={() => setTimerKind("phoneClock")} />
              <Chip label={t("ayarlar.timerKindNotification")} selected={timerKind === "notification"} onPress={() => setTimerKind("notification")} />
            </Row>
            <Text variant="small">{t("ayarlar.timerKindNote")}</Text>
          </>
        )}
      </Card>

      <Card>
        <Text variant="h3">{t("guidance.title")}</Text>
        <GuidanceSwitch />
        <Text variant="small">{t("guidance.settingNote")}</Text>
      </Card>

      <Card>
        <Text variant="h3">{t("nutrition.title")}</Text>
        <OnOff label={t("nutrition.setting")} on={nutrition} onChange={setNutrition} />
        <Text variant="small">{t("nutrition.settingNote")}</Text>
      </Card>

      <Card>
        <Text variant="h3">{t("ayarlar.reminders")}</Text>
        <OnOff
          label={t("ayarlar.pantryReminders")}
          on={reminders.enabled}
          onChange={(v) => {
            setReminders({ ...reminders, enabled: v });
            if (v) void askReminderPermission();
          }}
        />
        <Text variant="small">{t("ayarlar.pantryRemindersNote")}</Text>
        {reminders.enabled && (
          <>
            <OnOff label={t("ayarlar.reminderWeek")} on={reminders.weekStart} onChange={(v) => setReminders({ ...reminders, weekStart: v })} />
            <OnOff label={t("ayarlar.reminderDays")} on={reminders.pantryDays} onChange={(v) => setReminders({ ...reminders, pantryDays: v })} />
          </>
        )}
      </Card>

      <Card>
        <Text variant="h3">{t("ayarlar.import")}</Text>
        <Text variant="bodySmall" accessibilityLiveRegion="polite">
          {importUsageText(importLog, toIsoDate(now()).slice(0, 7))}
        </Text>
        <OnOff label={t("ayarlar.aiReading")} on={consent === "yes"} onChange={setConsent} />
        <Text variant="small">{t("ayarlar.aiReadingNote", { names: AI_PROVIDER_NAMES })}</Text>
        <OnOff label={t("suggest.setting")} on={suggesting} onChange={setSuggesting} />
        <Text variant="small">{t("suggest.settingNote")}</Text>
      </Card>

      <VideoSettings />

      <Card>
        <Text variant="h3">{t("ayarlar.data")}</Text>
        <Text variant="small">{t("mobile.data.note")}</Text>
        <Button title={t("ayarlar.loadDemo")} size="sm" variant="soft" onPress={() => st.loadDemo()} />
        <Text variant="small">{t("ayarlar.demoNote")}</Text>
        {confirm === "reset" ? (
          <View style={{ gap: 8 }}>
            <Text variant="bodySmall">{t("mobile.data.resetText")}</Text>
            <Row>
              <Button title={t("ayarlar.resetYes")} size="sm" onPress={() => st.resetAll()} />
              <Button title={t("form.bulk.cancel")} size="sm" variant="secondary" onPress={() => setConfirm(null)} />
            </Row>
          </View>
        ) : (
          <Button title={t("ayarlar.reset")} variant="ghost" size="sm" onPress={() => setConfirm("reset")} />
        )}
      </Card>
      <Card>
        <Text variant="h3">{t("ayarlar.about")}</Text>
        <Row>
          <Button title={t("ayarlar.privacy")} size="sm" variant="soft" onPress={() => void Linking.openURL(PRIVACY_URL)} />
          <Button title={t("ayarlar.support")} size="sm" variant="soft" onPress={() => void Linking.openURL(SUPPORT_URL)} />
        </Row>
        <Text variant="small">{t("app.name")} · {Constants.expoConfig?.version}</Text>
      </Card>
    </Screen>
  );
}

/** An on/off pair under its label, grouped so a screen reader says which setting "Kapalı" belongs to. */
function OnOff({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 8 }}>
      <Text weight="semibold">{label}</Text>
      <Row>
        <Chip label={t("ayarlar.on")} selected={on} onPress={() => onChange(true)} />
        <Chip label={t("ayarlar.off")} selected={!on} onPress={() => onChange(false)} />
      </Row>
    </View>
  );
}
