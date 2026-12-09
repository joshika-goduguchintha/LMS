-- ============================================================
-- Library Management System — Complete Database Schema
-- Run this in the Supabase SQL Editor
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. PROFILES (linked to auth.users)
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'student', 'faculty')),
  phone TEXT,
  department TEXT,
  student_id TEXT UNIQUE,
  faculty_id TEXT UNIQUE,
  avatar_url TEXT,
  membership_status TEXT DEFAULT 'active' CHECK (membership_status IN ('active', 'suspended', 'expired')),
  must_change_password BOOLEAN DEFAULT TRUE,
  max_books INTEGER DEFAULT 5,
  max_loan_days INTEGER DEFAULT 14,
  max_renewals INTEGER DEFAULT 2,
  fine_exempt BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_email ON profiles(email);

-- ============================================================
-- 2. CATEGORIES
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 3. AUTHORS
-- ============================================================
CREATE TABLE IF NOT EXISTS authors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  bio TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_authors_name ON authors(name);

-- ============================================================
-- 4. BOOKS (covers books, journals, articles, research papers)
-- ============================================================
CREATE TABLE IF NOT EXISTS books (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  isbn TEXT UNIQUE,
  resource_type TEXT NOT NULL DEFAULT 'book' CHECK (resource_type IN ('book', 'journal', 'article', 'research_paper')),
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  publisher TEXT,
  publish_year INTEGER,
  edition TEXT,
  description TEXT,
  cover_url TEXT,
  total_copies INTEGER NOT NULL DEFAULT 1 CHECK (total_copies >= 0),
  available_copies INTEGER NOT NULL DEFAULT 1 CHECK (available_copies >= 0),
  location TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT available_lte_total CHECK (available_copies <= total_copies)
);

CREATE INDEX idx_books_title ON books USING gin(to_tsvector('english', title));
CREATE INDEX idx_books_resource_type ON books(resource_type);
CREATE INDEX idx_books_category ON books(category_id);
CREATE INDEX idx_books_isbn ON books(isbn);

-- ============================================================
-- 5. BOOK_AUTHORS (many-to-many)
-- ============================================================
CREATE TABLE IF NOT EXISTS book_authors (
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, author_id)
);

-- ============================================================
-- 6. LOANS
-- ============================================================
CREATE TABLE IF NOT EXISTS loans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  issued_by UUID REFERENCES profiles(id),
  issue_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_date TIMESTAMPTZ NOT NULL,
  return_date TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'returned', 'overdue', 'lost', 'damaged')),
  renewals_used INTEGER DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_loans_user ON loans(user_id);
CREATE INDEX idx_loans_book ON loans(book_id);
CREATE INDEX idx_loans_status ON loans(status);
CREATE INDEX idx_loans_due_date ON loans(due_date);

-- ============================================================
-- 7. RESERVATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'fulfilled', 'cancelled', 'expired')),
  queue_position INTEGER,
  expires_at TIMESTAMPTZ,
  notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_reservations_user ON reservations(user_id);
CREATE INDEX idx_reservations_book ON reservations(book_id);
CREATE INDEX idx_reservations_status ON reservations(status);

-- ============================================================
-- 8. FINES
-- ============================================================
CREATE TABLE IF NOT EXISTS fines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  loan_id UUID REFERENCES loans(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  amount DECIMAL(10,2) NOT NULL CHECK (amount >= 0),
  reason TEXT NOT NULL CHECK (reason IN ('overdue', 'damaged', 'lost', 'other')),
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'paid', 'waived', 'partial')),
  paid_amount DECIMAL(10,2) DEFAULT 0 CHECK (paid_amount >= 0),
  notes TEXT,
  waived_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_fines_user ON fines(user_id);
CREATE INDEX idx_fines_status ON fines(status);
CREATE UNIQUE INDEX idx_fines_unique_loan ON fines(loan_id, reason) WHERE loan_id IS NOT NULL;

-- ============================================================
-- 9. PAYMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fine_id UUID NOT NULL REFERENCES fines(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
  payment_method TEXT DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card', 'online', 'other')),
  received_by UUID REFERENCES profiles(id),
  transaction_ref TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payments_fine ON payments(fine_id);
CREATE INDEX idx_payments_user ON payments(user_id);

-- ============================================================
-- 10. READING LISTS
-- ============================================================
CREATE TABLE IF NOT EXISTS reading_lists (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, book_id)
);

-- ============================================================
-- 11. NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info' CHECK (type IN ('info', 'warning', 'success', 'error', 'due_reminder', 'overdue', 'reservation', 'fine')),
  is_read BOOLEAN DEFAULT FALSE,
  link TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(user_id, is_read);

-- ============================================================
-- 12. AUDIT LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  details JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- ============================================================
-- 13. SYSTEM SETTINGS
-- ============================================================
CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID REFERENCES profiles(id)
);

-- Insert default settings
INSERT INTO system_settings (key, value, description) VALUES
  ('default_loan_days', '14', 'Default loan period in days'),
  ('default_max_books', '5', 'Default max books per student'),
  ('faculty_max_books', '10', 'Max books for faculty'),
  ('faculty_loan_days', '30', 'Loan period for faculty'),
  ('fine_per_day', '5.00', 'Fine per overdue day in currency'),
  ('max_renewals', '2', 'Maximum renewals per loan'),
  ('reservation_expiry_hours', '48', 'Hours before reservation expires'),
  ('lost_book_fine_multiplier', '3', 'Multiplier of book price for lost books'),
  ('damaged_book_fine_percent', '50', 'Percentage of book price for damaged books')
ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- Function to handle new user registration -> create profile (safe & idempotent)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, must_change_password)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'role', 'student'),
    TRUE
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Catch any table resolution or profile error so auth.users insertion is never blocked!
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger for auto profile creation
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to issue a book (atomic)
CREATE OR REPLACE FUNCTION issue_book(
  p_book_id UUID,
  p_user_id UUID,
  p_issued_by UUID,
  p_due_date TIMESTAMPTZ
)
RETURNS UUID AS $$
DECLARE
  v_loan_id UUID;
  v_available INTEGER;
  v_active_loans INTEGER;
  v_max_books INTEGER;
BEGIN
  -- Check availability
  SELECT available_copies INTO v_available FROM books WHERE id = p_book_id FOR UPDATE;
  IF v_available IS NULL THEN
    RAISE EXCEPTION 'Book not found';
  END IF;
  IF v_available <= 0 THEN
    RAISE EXCEPTION 'No copies available';
  END IF;

  -- Check borrowing limit
  SELECT COUNT(*) INTO v_active_loans FROM loans WHERE user_id = p_user_id AND status = 'active';
  SELECT max_books INTO v_max_books FROM profiles WHERE id = p_user_id;
  IF v_active_loans >= v_max_books THEN
    RAISE EXCEPTION 'Borrowing limit reached';
  END IF;

  -- Create loan
  INSERT INTO loans (book_id, user_id, issued_by, due_date)
  VALUES (p_book_id, p_user_id, p_issued_by, p_due_date)
  RETURNING id INTO v_loan_id;

  -- Decrease available copies
  UPDATE books SET available_copies = available_copies - 1, updated_at = NOW() WHERE id = p_book_id;

  RETURN v_loan_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to return a book (atomic)
CREATE OR REPLACE FUNCTION return_book(
  p_loan_id UUID,
  p_status TEXT DEFAULT 'returned',
  p_notes TEXT DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
  v_book_id UUID;
  v_loan_status TEXT;
BEGIN
  SELECT book_id, status INTO v_book_id, v_loan_status FROM loans WHERE id = p_loan_id FOR UPDATE;
  IF v_book_id IS NULL THEN
    RAISE EXCEPTION 'Loan not found';
  END IF;
  IF v_loan_status NOT IN ('active', 'overdue') THEN
    RAISE EXCEPTION 'Loan is not active';
  END IF;

  -- Update loan
  UPDATE loans SET
    status = p_status,
    return_date = NOW(),
    notes = COALESCE(p_notes, notes),
    updated_at = NOW()
  WHERE id = p_loan_id;

  -- Increase available copies (unless lost)
  IF p_status != 'lost' THEN
    UPDATE books SET available_copies = available_copies + 1, updated_at = NOW() WHERE id = v_book_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to calculate overdue fines
CREATE OR REPLACE FUNCTION calculate_overdue_fines()
RETURNS INTEGER AS $$
DECLARE
  v_count INTEGER := 0;
  v_fine_rate DECIMAL;
  r RECORD;
BEGIN
  SELECT (value)::DECIMAL INTO v_fine_rate FROM system_settings WHERE key = 'fine_per_day';
  IF v_fine_rate IS NULL THEN v_fine_rate := 5.00; END IF;

  -- Mark overdue loans
  UPDATE loans SET status = 'overdue', updated_at = NOW()
  WHERE status = 'active' AND due_date < NOW();

  -- Create fines for overdue loans without existing overdue fine
  FOR r IN
    SELECT l.id AS loan_id, l.user_id,
           EXTRACT(DAY FROM (NOW() - l.due_date))::INTEGER AS days_overdue
    FROM loans l
    LEFT JOIN profiles p ON l.user_id = p.id
    WHERE l.status = 'overdue'
      AND (p.fine_exempt IS NULL OR p.fine_exempt = FALSE)
      AND NOT EXISTS (
        SELECT 1 FROM fines f WHERE f.loan_id = l.id AND f.reason = 'overdue'
      )
  LOOP
    INSERT INTO fines (loan_id, user_id, amount, reason)
    VALUES (r.loan_id, r.user_id, r.days_overdue * v_fine_rate, 'overdue');
    v_count := v_count + 1;
  END LOOP;

  -- Update existing overdue fines
  UPDATE fines SET
    amount = (
      SELECT EXTRACT(DAY FROM (NOW() - l.due_date))::INTEGER * v_fine_rate
      FROM loans l WHERE l.id = fines.loan_id
    ),
    updated_at = NOW()
  WHERE reason = 'overdue'
    AND status IN ('unpaid', 'partial')
    AND loan_id IN (SELECT id FROM loans WHERE status = 'overdue');

  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE books ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE fines ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Helper function to get user role
CREATE OR REPLACE FUNCTION get_user_role(user_id UUID)
RETURNS TEXT AS $$
  SELECT role FROM profiles WHERE id = user_id;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- PROFILES policies
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON profiles FOR SELECT USING (get_user_role(auth.uid()) = 'admin');
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
CREATE POLICY "Admins can manage all profiles" ON profiles FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- BOOKS policies (everyone can read, admins can write)
CREATE POLICY "Anyone can view books" ON books FOR SELECT USING (TRUE);
CREATE POLICY "Admins can manage books" ON books FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- CATEGORIES policies
CREATE POLICY "Anyone can view categories" ON categories FOR SELECT USING (TRUE);
CREATE POLICY "Admins can manage categories" ON categories FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- AUTHORS policies
CREATE POLICY "Anyone can view authors" ON authors FOR SELECT USING (TRUE);
CREATE POLICY "Admins can manage authors" ON authors FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- BOOK_AUTHORS policies
CREATE POLICY "Anyone can view book_authors" ON book_authors FOR SELECT USING (TRUE);
CREATE POLICY "Admins can manage book_authors" ON book_authors FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- LOANS policies
CREATE POLICY "Users can view own loans" ON loans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all loans" ON loans FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- RESERVATIONS policies
CREATE POLICY "Users can view own reservations" ON reservations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create reservations" ON reservations FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can cancel own reservations" ON reservations FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all reservations" ON reservations FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- FINES policies
CREATE POLICY "Users can view own fines" ON fines FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all fines" ON fines FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- PAYMENTS policies
CREATE POLICY "Users can view own payments" ON payments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all payments" ON payments FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- READING_LISTS policies
CREATE POLICY "Users can manage own reading lists" ON reading_lists FOR ALL USING (auth.uid() = user_id);

-- NOTIFICATIONS policies
CREATE POLICY "Users can view own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own notifications" ON notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all notifications" ON notifications FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- AUDIT_LOGS policies
CREATE POLICY "Admins can view audit logs" ON audit_logs FOR SELECT USING (get_user_role(auth.uid()) = 'admin');
CREATE POLICY "System can insert audit logs" ON audit_logs FOR INSERT WITH CHECK (TRUE);

-- SYSTEM_SETTINGS policies
CREATE POLICY "Anyone can view settings" ON system_settings FOR SELECT USING (TRUE);
CREATE POLICY "Admins can manage settings" ON system_settings FOR ALL USING (get_user_role(auth.uid()) = 'admin');

-- ============================================================
-- SEED DATA
-- ============================================================

-- Insert sample categories
INSERT INTO categories (name, description) VALUES
  ('Computer Science', 'Books on programming, algorithms, and computing'),
  ('Mathematics', 'Mathematics and statistics textbooks'),
  ('Physics', 'Physics and applied physics'),
  ('Literature', 'Fiction, poetry, and literary criticism'),
  ('Engineering', 'Engineering and technology'),
  ('Business', 'Business, management, and economics'),
  ('History', 'Historical texts and analyses'),
  ('Biology', 'Biology and life sciences'),
  ('Chemistry', 'Chemistry and biochemistry'),
  ('Philosophy', 'Philosophy and ethics')
ON CONFLICT (name) DO NOTHING;
