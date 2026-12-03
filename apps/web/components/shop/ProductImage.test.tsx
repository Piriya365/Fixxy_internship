import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProductImage } from "./ProductImage";

const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

describe("ProductImage", () => {
  it("renders a legacy base64 image without crashing, unoptimized", () => {
    render(<ProductImage src={PIXEL} alt="Old product" sizes="100px" />);
    const img = screen.getByAltText("Old product");
    expect(img.getAttribute("src")).toBe(PIXEL);
  });

  it("falls back to the placeholder for an empty src", () => {
    render(<ProductImage src="" alt="No photo" sizes="100px" />);
    expect(screen.getByAltText("No photo").getAttribute("src")).toContain("no_image.png");
  });

  it("serves an arbitrary https host as-is instead of through the optimizer", () => {
    render(<ProductImage src="https://cdn.example.com/p.png" alt="Remote" sizes="100px" />);
    expect(screen.getByAltText("Remote").getAttribute("src")).toBe("https://cdn.example.com/p.png");
  });
});
