import { useSeo } from "@/hooks/use-seo";
import PolicyChat from "@/features/policy-work/PolicyChat";

const TexasClimatePolicyChatPage = () => {
  useSeo({
    title: "Texas Climate Policy Chat (2027 Strategy v2.6) | Austin Clean Energy",
    description:
      "Ask questions about the 17 Texas executive-branch climate initiatives, 68 campaign tasks, 50 vetted partners, and school/muni savings assumptions.",
  });

  return <PolicyChat />;
};

export default TexasClimatePolicyChatPage;