-- 20240402_exams_v3.sql

-- 1. Create exams table if not exists (preserve existing data)
CREATE TABLE IF NOT EXISTS public.exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    duration_minutes INTEGER NOT NULL DEFAULT 30,
    target_group user_group NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Create questions table
CREATE TABLE IF NOT EXISTS public.questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID REFERENCES public.exams(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    options TEXT[] NOT NULL,
    correct_option_index INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Create exam_attempts table
CREATE TABLE IF NOT EXISTS public.exam_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    exam_id UUID REFERENCES public.exams(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    completed_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Enable RLS
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies

-- Exams: Read access based on user_group
DO $$ BEGIN
    DROP POLICY IF EXISTS "Exams are viewable by group" ON public.exams;
    CREATE POLICY "Exams are viewable by group" ON public.exams
    FOR SELECT TO authenticated
    USING (target_group = get_user_group(auth.uid()) OR has_role('admin', auth.uid()));
END $$;

-- Questions: Read access if the student can see the exam
DO $$ BEGIN
    DROP POLICY IF EXISTS "Questions are viewable by group" ON public.questions;
    CREATE POLICY "Questions are viewable by group" ON public.questions
    FOR SELECT TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.exams e 
        WHERE e.id = questions.exam_id 
        AND (e.target_group = get_user_group(auth.uid()) OR has_role('admin', auth.uid()))
    ));
END $$;

-- Exam Attempts: Students can see their own, admins see all
DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can view their own attempts" ON public.exam_attempts;
    CREATE POLICY "Users can view their own attempts" ON public.exam_attempts
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR has_role('admin', auth.uid()));

    DROP POLICY IF EXISTS "Users can insert their own attempts" ON public.exam_attempts;
    CREATE POLICY "Users can insert their own attempts" ON public.exam_attempts
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());
END $$;

-- 6. Seed Data

-- A. School Exam
DO $$ 
DECLARE
    school_exam_id UUID;
BEGIN
    INSERT INTO public.exams (title, description, duration_minutes, target_group)
    VALUES ('Mathematics Basics', 'A foundational quiz on algebra and geometry for school students.', 15, 'school')
    RETURNING id INTO school_exam_id;

    INSERT INTO public.questions (exam_id, question_text, options, correct_option_index) VALUES
    (school_exam_id, 'What is 15 + 27?', ARRAY['32', '42', '52', '38'], 1),
    (school_exam_id, 'Which shape has 4 equal sides?', ARRAY['Rectangle', 'Triangle', 'Square', 'Pentagon'], 2),
    (school_exam_id, 'What is the square root of 64?', ARRAY['6', '7', '8', '9'], 2),
    (school_exam_id, 'How many degrees are in a right angle?', ARRAY['45', '90', '180', '360'], 1),
    (school_exam_id, 'Simplify: 2x + 3x', ARRAY['5x', '6x', 'x^2', '5x^2'], 0);
END $$;

-- B. College Exam
DO $$ 
DECLARE
    college_exam_id UUID;
BEGIN
    INSERT INTO public.exams (title, description, duration_minutes, target_group)
    VALUES ('General Science Theory', 'Advanced concepts in physics, chemistry, and biology for college level.', 20, 'college')
    RETURNING id INTO college_exam_id;

    INSERT INTO public.questions (exam_id, question_text, options, correct_option_index) VALUES
    (college_exam_id, 'What is the speed of light in a vacuum?', ARRAY['3 x 10^8 m/s', '3 x 10^6 m/s', '1.5 x 10^8 m/s', '3 x 10^9 m/s'], 0),
    (college_exam_id, 'Which element has the atomic number 1?', ARRAY['Helium', 'Oxygen', 'Hydrogen', 'Nitrogen'], 2),
    (college_exam_id, 'What is the Powerhouse of the Cell?', ARRAY['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi Apparatus'], 1),
    (college_exam_id, 'Newton''s First Law of Motion is also known as:', ARRAY['Law of Gravity', 'Law of Inertia', 'Law of Action/Reaction', 'Law of Acceleration'], 1),
    (college_exam_id, 'What molecule carries genetic information?', ARRAY['RNA', 'ATP', 'DNA', 'Hemoglobin'], 2);
END $$;
