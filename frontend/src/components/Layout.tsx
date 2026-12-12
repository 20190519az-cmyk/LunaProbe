import { ReactNode } from "react";
import { Box, Flex, Text, Container, Theme } from "@radix-ui/themes";
import { Separator, Toaster } from "./ui";
import Navbar from "./Navbar";
import { useTranslation } from "react-i18next";
import { useTheme } from "../providers/ThemeProvider";

interface LayoutProps {
  children: ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const currentYear = new Date().getFullYear();
  const { t } = useTranslation();
  const { appearance } = useTheme();

  return (
    <Theme appearance={appearance} accentColor="indigo" className="app-theme">
      <Flex direction="column" className="min-h-[100vh]" >
        {/* 顶部导航栏 */}
        <Navbar />

        {/* 主要内容 */}
        <main className="grow px-2 pb-10">{children}</main>

        {/* 页脚 */}
        <Box>
          <Container>
            <Separator color="gray" />
            <Flex justify="center" align="center" py="3" direction="column">
              <Text size="2" color="gray">
                <a href="https://github.com/MarSeventh/LunaProbe" target="_blank" rel="noopener noreferrer">
                  {t("footer.copyright", { year: currentYear })}
                </a>
              </Text>
            </Flex>
          </Container>
        </Box>
        <Toaster />
      </Flex>
    </Theme>
  );
};

export default Layout;
