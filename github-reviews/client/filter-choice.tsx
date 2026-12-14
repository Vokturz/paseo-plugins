import { Icon } from "@getpaseo/plugin/client/react-native";
import type { ReactNode } from "react";
import { Text, View } from "react-native";

import type { Tokens } from "./design";
import { Interactive } from "./ui";

export function ChoiceGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", margin: -2 }}>{children}</View>;
}

export function FilterChoice({ t, label, icon, checked, onPress, disabled = false, radio = false }: {
  t: Tokens; label: string; icon?: string; checked: boolean; onPress: () => void; disabled?: boolean; radio?: boolean;
}) {
  const c = t.colors;
  return <View style={{ width: t.compact ? "100%" : "50%", padding: 2 }}>
    <Interactive t={t} accessibilityRole={radio ? "radio" : "checkbox"} accessibilityLabel={label} accessibilityState={{ checked, disabled }}
      disabled={disabled} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 9, flex: 1, minHeight: Math.max(36, t.touchTarget), paddingHorizontal: 10, paddingVertical: 6,
        borderRadius: t.radius.md, borderWidth: 1, borderColor: checked ? c.foreground : c.border, backgroundColor: checked ? c.surface2 : pressed ? c.surface1 : c.surface0, opacity: disabled ? 0.45 : 1 })}>
      <View style={{ width: 14, height: 14, borderRadius: radio ? 7 : 2, borderWidth: 1.5, borderColor: checked ? c.foreground : c.foregroundMuted, alignItems: "center", justifyContent: "center" }}>
        {checked && (radio ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.foreground }} /> : <Icon name="Check" size={10} color={c.foreground} />)}
      </View>
      {icon && <Icon name={icon} size={13} color={c.foregroundMuted} />}
      <Text numberOfLines={1} style={{ flex: 1, color: c.foreground, fontSize: 13, fontWeight: checked ? "600" : "400" }}>{label}</Text>
    </Interactive>
  </View>;
}
