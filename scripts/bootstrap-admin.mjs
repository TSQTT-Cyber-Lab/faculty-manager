import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.ADMIN_LOGIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

if (!supabaseUrl || !serviceRoleKey || !email || !password) {
  throw new Error(
    "Admin bootstrap requires Supabase URL, service-role key, admin email, and bootstrap password."
  );
}

if (password.length < 6) {
  throw new Error("BOOTSTRAP_ADMIN_PASSWORD must contain at least 6 characters.");
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

let existingUser;
for (let page = 1; ; page += 1) {
  const { data, error } = await supabase.auth.admin.listUsers({
    page,
    perPage: 1000,
  });
  if (error) throw new Error(`Could not list Supabase users: ${error.message}`);

  existingUser = data.users.find((user) => user.email?.toLowerCase() === email);
  if (existingUser || data.users.length < 1000) break;
}

let userId;
if (existingUser) {
  const { data, error } = await supabase.auth.admin.updateUserById(existingUser.id, {
    password,
    email_confirm: true,
    user_metadata: { full_name: "Quản trị viên" },
  });
  if (error) throw new Error(`Could not update bootstrap admin: ${error.message}`);
  userId = data.user.id;
} else {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Quản trị viên" },
  });
  if (error) throw new Error(`Could not create bootstrap admin: ${error.message}`);
  userId = data.user.id;
}

const { error: profileError } = await supabase.from("user_profiles").upsert(
  {
    user_id: userId,
    full_name: "Quản trị viên",
    role: "admin",
    lecturer_id: null,
  },
  { onConflict: "user_id" }
);
if (profileError) {
  throw new Error(`Could not assign the admin role: ${profileError.message}`);
}

console.log(`Admin account is ready: ${email}`);
