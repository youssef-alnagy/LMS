import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/components/ui/test-utils";
import { NameList, UserText } from "./name-list";

describe("NameList", () => {
  it("wraps every name in its own bidi island and joins them with the locale conjunction (ar)", () => {
    const { container } = renderWithIntl(<NameList names={["Andrew Hunt", "David Thomas"]} />, {
      locale: "ar",
    });
    const islands = container.querySelectorAll("span[dir=auto]");
    expect([...islands].map((node) => node.textContent)).toEqual(["Andrew Hunt", "David Thomas"]);
    expect(container.textContent).toMatch(/Andrew Hunt و David Thomas/);
  });

  it("joins with commas in English", () => {
    const { container } = renderWithIntl(<NameList names={["A", "B", "C"]} />);
    expect(container.textContent).toBe("A, B, and C");
  });

  it("shows the empty text when there are no names", () => {
    const { container } = renderWithIntl(<NameList names={[]} empty="No authors" />);
    expect(container.textContent).toBe("No authors");
  });
});

describe("UserText", () => {
  it("marks user data as its own bidi island", () => {
    const { container } = renderWithIntl(<UserText>Fiction (روايات)</UserText>);
    expect(container.querySelector("span[dir=auto]")?.textContent).toBe("Fiction (روايات)");
  });
});
