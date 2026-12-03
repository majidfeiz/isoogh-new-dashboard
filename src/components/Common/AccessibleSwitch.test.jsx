import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import AccessibleSwitch from "./AccessibleSwitch.jsx";

test("toggles through the whole accessible switch button", () => {
  const onChange = jest.fn();
  render(<AccessibleSwitch checked={false} label="یادآوری خودکار" onChange={onChange} />);
  const control = screen.getByRole("switch", { name: /یادآوری خودکار/ });
  expect(control).toHaveAttribute("aria-checked", "false");
  fireEvent.click(control);
  expect(onChange).toHaveBeenCalledWith(true);
});

test("disabled switch does not toggle", () => {
  const onChange = jest.fn();
  render(<AccessibleSwitch checked disabled label="مرحله فعال" onChange={onChange} />);
  fireEvent.click(screen.getByRole("switch", { name: /مرحله فعال/ }));
  expect(onChange).not.toHaveBeenCalled();
});
