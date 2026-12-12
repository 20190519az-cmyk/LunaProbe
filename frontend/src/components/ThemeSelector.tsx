import React from "react";
import { Text, Flex } from "@radix-ui/themes";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "./ui";
import { SunIcon, MoonIcon, DesktopIcon, CheckIcon } from "@radix-ui/react-icons";
import { useTheme } from "../providers/ThemeProvider";
import { useTranslation } from "react-i18next";

type ThemeMode = "light" | "dark" | "system";

const ThemeSelector: React.FC = () => {
    const { mode, setMode } = useTheme();
    const { t } = useTranslation();

    const themes: { mode: ThemeMode; icon: React.ReactNode; labelKey: string }[] = [
        { mode: "light", icon: <SunIcon width="14" height="14" />, labelKey: "theme.light" },
        { mode: "dark", icon: <MoonIcon width="14" height="14" />, labelKey: "theme.dark" },
        { mode: "system", icon: <DesktopIcon width="14" height="14" />, labelKey: "theme.system" },
    ];

    const currentTheme = themes.find((t) => t.mode === mode) || themes[0];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger aria-label={t("nav.theme")} title={t("nav.theme")} className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground [&_svg]:size-[18px]">
          {currentTheme.icon}
        </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {themes.map((theme) => (
                    <DropdownMenuItem
                        key={theme.mode}
                        onClick={() => setMode(theme.mode)}
                    >
                        <Flex
                            gap="2"
                            align="center"
                            justify="between"
                            style={{ width: "100%" }}
                        >
                            <Flex gap="2" align="center">
                                {theme.icon}
                                <Text size="2">{t(theme.labelKey)}</Text>
                            </Flex>
                            {mode === theme.mode && <CheckIcon width="14" height="14" />}
                        </Flex>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export default ThemeSelector;
