import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CustomerSignupFlow } from "./customer-signup-flow";

jest.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => "/customer/sign-up",
  Link: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a>,
}));

jest.mock("../api/auth-api", () => ({
  requestCustomerOtp: jest.fn().mockResolvedValue({
    requestId: "req-1",
    phone: "03001234567",
    expiresInMs: 300000,
    resendAfterMs: 900000,
    maxAttempts: 3,
  }),
  OTP_RULES: { expiresInMs: 300000, resendAfterMs: 900000, maxAttempts: 3 },
  completeCustomerSignup: jest.fn().mockResolvedValue({
    accessToken: "tok",
    refreshToken: "ref",
    user: { id: "1", phone: "03001234567", name: "Ahmad Khan", role: "CUSTOMER" },
  }),
}));

describe("CustomerSignupFlow", () => {
  it("renders name and phone step initially", () => {
    render(<CustomerSignupFlow />);
    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone/i)).toBeInTheDocument();
  });

  it("shows worker badge and sign in link", () => {
    render(<CustomerSignupFlow />);
    expect(screen.getByText(/customer portal/i)).toBeInTheDocument();
  });

  it("progresses to OTP step after valid name and phone submission", async () => {
    render(<CustomerSignupFlow />);
    const nameInput = screen.getByLabelText(/name/i);
    const phoneInput = screen.getByLabelText(/phone/i);
    fireEvent.change(nameInput, { target: { value: "Ahmad Khan" } });
    fireEvent.change(phoneInput, { target: { value: "03001234567" } });
    const submitButton = screen.getByRole("button", { name: /get otp/i });
    fireEvent.click(submitButton);
    await waitFor(() => {
      expect(screen.getAllByRole("textbox")).toHaveLength(6);
    });
  });

  it("shows validation error for empty name in customer signup", async () => {
    render(<CustomerSignupFlow />);
    const phoneInput = screen.getByLabelText(/phone/i);
    fireEvent.change(phoneInput, { target: { value: "03001234567" } });
    const submitButton = screen.getByRole("button", { name: /get otp/i });
    fireEvent.click(submitButton);
    await waitFor(() => {
      expect(screen.getByText(/please enter your full name|full name must be at least 2 characters/i)).toBeInTheDocument();
    });
  });

  it("shows validation error for invalid phone", async () => {
    render(<CustomerSignupFlow />);
    const nameInput = screen.getByLabelText(/name/i);
    const phoneInput = screen.getByLabelText(/phone/i);
    fireEvent.change(nameInput, { target: { value: "Ahmad Khan" } });
    fireEvent.change(phoneInput, { target: { value: "123" } });
    const submitButton = screen.getByRole("button", { name: /get otp/i });
    fireEvent.click(submitButton);
    await waitFor(() => {
      expect(screen.getByText(/enter a valid pakistani mobile number/i)).toBeInTheDocument();
    });
  });
});