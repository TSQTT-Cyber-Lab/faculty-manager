import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { PageHeader } from "@/components/ui";

export default function AccountPage() {
  return (
    <>
      <PageHeader title="Đổi mật khẩu" subtitle="Dùng mật khẩu mạnh và không chia sẻ cho người khác." />
      <ChangePasswordForm />
    </>
  );
}
