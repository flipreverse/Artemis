import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { ActivatedRoute, ParamMap, convertToParamMap } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { MockComponent, MockPipe, MockProvider } from 'ng-mocks';
import { ArtemisDatePipe } from 'app/foundation/pipes/artemis-date.pipe';
import { AlertService } from 'app/foundation/service/alert.service';
import { PracticeQuizComponent } from 'app/atlas/overview/practice-quiz/practice-quiz.component';
import { PracticeQuizService } from 'app/atlas/overview/practice-quiz/practice-quiz.service';
import { ArtemisQuizService } from 'app/quiz/shared/service/quiz.service';
import { PracticeSessionDTO, PracticeSessionReviewDTO, PracticeSessionSummaryDTO } from 'app/atlas/overview/practice-quiz/practice-quiz.model';
import { ScoringType } from 'app/quiz/shared/entities/quiz-question.model';
import { QuizSubmission } from 'app/quiz/shared/entities/quiz-submission.model';
import { MultipleChoiceQuestionComponent } from 'app/quiz/shared/questions/multiple-choice-question/multiple-choice-question.component';
import { AnswerOption } from 'app/quiz/shared/entities/answer-option.model';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import enDashboard from 'src/main/webapp/i18n/en/student-dashboard.json';
import deDashboard from 'src/main/webapp/i18n/de/student-dashboard.json';
import enGlobal from 'src/main/webapp/i18n/en/global.json';
import deGlobal from 'src/main/webapp/i18n/de/global.json';
import enErrors from 'src/main/webapp/i18n/en/error.json';
import deErrors from 'src/main/webapp/i18n/de/error.json';

describe('PracticeQuizComponent', () => {
    let fixture: ComponentFixture<PracticeQuizComponent>;
    let component: PracticeQuizComponent;
    let practiceQuizService: PracticeQuizService;
    let paramMap: BehaviorSubject<ParamMap>;

    const mockSession: PracticeSessionDTO = {
        id: 42,
        courseId: 1,
        startTime: '2026-11-17T12:00:00Z',
        questions: [
            {
                id: 101,
                title: 'Question 1',
                text: 'Polymorphism',
                points: 2,
                type: 'multiple-choice',
                singleChoice: false,
                answerOptions: [
                    { id: 201, text: 'A' },
                    { id: 202, text: 'B' },
                ],
            },
        ],
    };

    const mockReview: PracticeSessionReviewDTO = {
        id: 42,
        courseId: 1,
        startTime: '2026-11-17T12:00:00Z',
        completedAt: '2026-11-17T12:05:00Z',
        score: 2,
        maxPoints: 2,
        questions: [
            {
                question: {
                    id: 101,
                    title: 'Question 1',
                    text: 'Polymorphism',
                    points: 2,
                    type: 'multiple-choice',
                    answerOptions: [
                        { id: 201, text: 'A', isCorrect: true, explanation: 'Correct' },
                        { id: 202, text: 'B', isCorrect: false },
                    ],
                },
                score: 2,
                submittedAnswer: '{"selectedOptions":[{"id":201}]}',
            },
        ],
    };

    const mockSummary: PracticeSessionSummaryDTO = {
        id: 42,
        courseId: 1,
        startTime: '2026-11-17T12:00:00Z',
        completedAt: '2026-11-17T12:05:00Z',
        score: 2,
        maxPoints: 2,
        completed: true,
    };

    beforeEach(async () => {
        paramMap = new BehaviorSubject(convertToParamMap({ courseId: '1' }));
        await TestBed.configureTestingModule({
            imports: [PracticeQuizComponent, MockPipe(ArtemisDatePipe), MockComponent(MultipleChoiceQuestionComponent)],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                MockProvider(AlertService),
                provideTranslateService(),
                MockProvider(PracticeQuizService),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        parent: {
                            paramMap,
                        },
                    },
                },
            ],
        }).compileComponents();

        const translateService = TestBed.inject(TranslateService);
        translateService.setTranslation('en', { ...enDashboard, ...enGlobal, ...enErrors });
        translateService.setTranslation('de', { ...deDashboard, ...deGlobal, ...deErrors });
        translateService.use('en');

        fixture = TestBed.createComponent(PracticeQuizComponent);
        component = fixture.componentInstance;
        practiceQuizService = TestBed.inject(PracticeQuizService);
        vi.spyOn(practiceQuizService, 'isPracticeReady').mockReturnValue(of(true));
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should stay in OVERVIEW when no active session exists', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary]));

        component.ngOnInit();

        expect(component.state()).toBe('OVERVIEW');
        expect(component.pastSessions()).toEqual([mockSummary]);
        expect(component.currentSession()).toBeNull();
    });

    it('should resume into QUIZ state when an active session is returned', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(mockSession));

        component.ngOnInit();

        expect(component.state()).toBe('QUIZ');
        expect(component.currentSession()).toEqual(mockSession);
        expect(component.activeQuestions()).toHaveLength(1);
        expect(component.activeQuestions()[0].id).toBe(101);
    });

    it('should start a new quiz session on startNewQuiz', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([]));
        vi.spyOn(practiceQuizService, 'startSession').mockReturnValue(of(mockSession));

        component.ngOnInit();
        component.startNewQuiz();

        expect(component.state()).toBe('QUIZ');
        expect(component.currentSession()).toEqual(mockSession);
        expect(component.activeQuestions()).toHaveLength(1);
        expect(component.activeQuestions()[0].id).toBe(101);
    });

    it('shows a waiting state and keeps history available when no questions are eligible', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary]));
        vi.mocked(practiceQuizService.isPracticeReady).mockReturnValue(of(false));
        const start = vi.spyOn(practiceQuizService, 'startSession');

        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[data-testid="start-practice-quiz"]')).toBeNull();
        expect(component.practiceReady()).toBe(false);
        expect(component.pastSessions()).toEqual([mockSummary]);
        component.startNewQuiz();
        expect(start).not.toHaveBeenCalled();
    });

    it('closes the practice view without requesting history or readiness when the current session is forbidden', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(throwError(() => ({ status: 403 })));
        const history = vi.spyOn(practiceQuizService, 'getPastSessions');

        fixture.detectChanges();

        expect(component.state()).toBe('UNAVAILABLE');
        expect(fixture.nativeElement.querySelector('[data-testid="practice-unavailable"]')).not.toBeNull();
        expect(history).not.toHaveBeenCalled();
        expect(practiceQuizService.isPracticeReady).not.toHaveBeenCalled();
    });

    it.each(['start', 'resume', 'review', 'submit', 'readiness', 'history'] as const)('clears loaded course data when %s is forbidden', (operation) => {
        const denied = throwError(() => ({ status: 403 }));
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        const history = vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary]));
        component.ngOnInit();
        component.setupQuizSession(mockSession);
        component.setupReview(mockReview);

        switch (operation) {
            case 'start':
                vi.spyOn(practiceQuizService, 'startSession').mockReturnValue(denied);
                component.startNewQuiz();
                break;
            case 'review':
                vi.spyOn(practiceQuizService, 'getSessionReview').mockReturnValue(denied);
                component.openReview(42);
                break;
            case 'resume':
                vi.spyOn(practiceQuizService, 'resumeSession').mockReturnValue(denied);
                component.resumeSession(42);
                break;
            case 'submit':
                vi.spyOn(practiceQuizService, 'submitSession').mockReturnValue(denied);
                component.submitQuiz();
                break;
            case 'history':
                history.mockReturnValue(denied);
                component.backToOverview();
                break;
            case 'readiness':
                vi.mocked(practiceQuizService.isPracticeReady).mockReturnValue(denied);
                component.backToOverview();
                break;
        }

        expect(component.state()).toBe('UNAVAILABLE');
        expect(component.currentSession()).toBeNull();
        expect(component.reviewSession()).toBeNull();
        expect(component.activeQuestions()).toEqual([]);
        expect(component.reviewQuestions()).toEqual([]);
        expect(component.reviewSelectedAnswerOptions()).toEqual({});
        expect(component.questionScores()).toEqual({});
        expect(component.pastSessions()).toEqual([]);
        expect(component.practiceReady()).toBeUndefined();
        expect(component.isSubmitting()).toBe(false);
        expect(component.isLoading()).toBe(false);
    });

    it('keeps history and its review available if readiness fails, and prevents starting a quiz', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary]));
        vi.mocked(practiceQuizService.isPracticeReady).mockReturnValue(throwError(() => ({ status: 503 })));
        vi.spyOn(practiceQuizService, 'getSessionReview').mockReturnValue(of(mockReview));
        const start = vi.spyOn(practiceQuizService, 'startSession');

        fixture.detectChanges();
        expect(component.pastSessions()).toEqual([mockSummary]);
        expect(component.practiceReady()).toBeUndefined();
        expect(fixture.nativeElement.querySelector('[data-testid="start-practice-quiz"]')).toBeNull();

        component.openReview(mockSummary.id);
        expect(component.reviewSession()).toEqual(mockReview);
        component.startNewQuiz();
        expect(start).not.toHaveBeenCalled();
    });

    it('cancels the review readiness check before loading fresh overview data', () => {
        const reviewReadiness = new Subject<boolean>();
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(mockSession));
        vi.spyOn(practiceQuizService, 'submitSession').mockReturnValue(of(mockReview));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary]));
        vi.mocked(practiceQuizService.isPracticeReady).mockReturnValueOnce(reviewReadiness).mockReturnValue(of(true));

        component.ngOnInit();
        component.submitQuiz();
        expect(component.state()).toBe('REVIEW');
        expect(reviewReadiness.observed).toBe(true);
        component.backToOverview();

        expect(reviewReadiness.observed).toBe(false);
        reviewReadiness.next(false);
        reviewReadiness.error({ status: 403 });
        expect(component.state()).toBe('OVERVIEW');
        expect(component.practiceReady()).toBe(true);
        expect(component.pastSessions()).toEqual([mockSummary]);
    });

    it('returns to the waiting state if the last question is withdrawn before starting', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary]));
        vi.mocked(practiceQuizService.isPracticeReady).mockReturnValueOnce(of(true)).mockReturnValue(of(false));
        vi.spyOn(practiceQuizService, 'startSession').mockReturnValue(throwError(() => ({ error: { message: 'error.noQuestionsAvailable' } })));
        const alert = vi.spyOn(TestBed.inject(AlertService), 'error');

        component.ngOnInit();
        component.startNewQuiz();

        expect(component.practiceReady()).toBe(false);
        expect(component.pastSessions()).toEqual([mockSummary]);
        expect(component.errorMessageKey()).toBeNull();
        expect(alert).not.toHaveBeenCalled();
    });

    it('should update selected options on onSelectedAnswerOptionsChange and report isAnswered', () => {
        const optionA = { id: 201, text: 'Option A' } as AnswerOption;
        const optionB = { id: 202, text: 'Option B' } as AnswerOption;

        expect(component.isAnswered(101)).toBe(false);

        component.onSelectedAnswerOptionsChange(101, [optionA]);
        expect(component.selectedAnswerOptions()[101]).toEqual([optionA]);
        expect(component.isAnswered(101)).toBe(true);

        component.onSelectedAnswerOptionsChange(101, [optionA, optionB]);
        expect(component.selectedAnswerOptions()[101]).toEqual([optionA, optionB]);

        // Zero-based option IDs across multiple questions
        const optionZero = { id: 0, text: 'Option 0' } as AnswerOption;
        component.onSelectedAnswerOptionsChange(101, [optionZero]);
        expect(component.isAnswered(101)).toBe(true);
        expect(component.selectedAnswerOptions()[101]).toEqual([optionZero]);

        const optionQ2 = { id: 0, text: 'Q2 Option 0' } as AnswerOption;
        component.onSelectedAnswerOptionsChange(102, [optionQ2]);
        expect(component.selectedAnswerOptions()[101]).toEqual([optionZero]);
        expect(component.selectedAnswerOptions()[102]).toEqual([optionQ2]);
    });

    it('should generate question tooltip in review mode and support navigateToQuestion', () => {
        component.setupReview(mockReview);

        expect(component.questionTooltip(101, 2)).toBe('2 / 2 points');
        expect(component.reviewQuestions()[0].scoringType).toBe(ScoringType.ALL_OR_NOTHING);
        expect(component.reviewSubmittedResult()).toBeDefined();
        const submission = component.reviewSubmittedResult()?.submission;
        expect(submission).toBeInstanceOf(QuizSubmission);
        expect(submission instanceof QuizSubmission ? submission.submittedAnswers : undefined).toHaveLength(1);

        const scrollSpy = vi.fn();
        const mockEl = { scrollIntoView: scrollSpy } as unknown as HTMLElement;
        vi.spyOn(document, 'getElementById').mockReturnValue(mockEl);

        component.navigateToQuestion(0);
        expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    });

    it('should submit answers and transition to REVIEW state', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([]));
        component.ngOnInit();

        component.setupQuizSession(mockSession);
        const optionA = { id: 201, text: 'Option A' } as AnswerOption;
        component.onSelectedAnswerOptionsChange(101, [optionA]);

        const submitSpy = vi.spyOn(practiceQuizService, 'submitSession').mockReturnValue(of(mockReview));

        component.submitQuiz();

        expect(submitSpy).toHaveBeenCalledWith(1, 42, {
            answers: [
                {
                    type: 'multiple-choice',
                    quizQuestion: { id: 101 },
                    selectedOptions: [{ id: 201 }],
                },
            ],
        });
        expect(component.state()).toBe('REVIEW');
        expect(component.reviewSession()).toEqual(mockReview);
        expect(component.reviewQuestions()).toHaveLength(1);
        expect(component.reviewSelectedAnswerOptions()[101]).toHaveLength(1);
        expect(component.reviewSelectedAnswerOptions()[101][0].id).toBe(201);
        expect(component.questionScores()[101]).toBe(2);
        expect(component.currentSession()).toBeNull();
    });

    it('opens only one review while the selected review is loading', () => {
        const pendingReview = new Subject<PracticeSessionReviewDTO>();
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary, { ...mockSummary, id: 43 }]));
        const getReview = vi.spyOn(practiceQuizService, 'getSessionReview').mockReturnValue(pendingReview);
        fixture.detectChanges();

        const reviewButtons = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('tbody button'));
        reviewButtons[0].click();
        reviewButtons[1].click();
        expect(getReview).toHaveBeenCalledExactlyOnceWith(1, 42);
        expect(component.isLoading()).toBe(true);
        pendingReview.next(mockReview);
        expect(component.reviewSession()?.id).toBe(42);
        expect(component.isLoading()).toBe(false);
    });

    it('switches the practice workflow, navigation labels and scores to German', () => {
        const pendingSubmit = new Subject<PracticeSessionReviewDTO>();
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([{ ...mockSummary, score: 1.5 }]));
        vi.spyOn(practiceQuizService, 'startSession').mockReturnValue(of(mockSession));
        vi.spyOn(practiceQuizService, 'submitSession').mockReturnValue(pendingSubmit);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Past Quizzes');

        TestBed.inject(TranslateService).use('de');
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Bisherige Quizze');
        expect(fixture.nativeElement.querySelector('tbody').textContent).toContain('1,5 / 2');
        expect(fixture.nativeElement.querySelector('tbody button').textContent).toBe('Auswertung ansehen');

        fixture.nativeElement.querySelector('[data-testid="start-practice-quiz"]').click();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('1 Frage · Übung');
        expect(fixture.nativeElement.querySelector('.quiz-nav-step').getAttribute('aria-label')).toBe('Frage 1');
        component.submitQuiz();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Wird abgegeben…');

        pendingSubmit.next(mockReview);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Smart-Quiz-Auswertung');
        expect(fixture.nativeElement.textContent).toContain('Erneut üben');
        expect(component.questionTooltip(101, 2)).toBe('2 / 2 Punkte');
    });

    it('should open review of past session and return back to overview', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary]));
        vi.spyOn(practiceQuizService, 'getSessionReview').mockReturnValue(of(mockReview));

        component.ngOnInit();
        component.openReview(42);

        expect(component.state()).toBe('REVIEW');
        expect(component.reviewSession()).toEqual(mockReview);
        expect(component.reviewQuestions()).toHaveLength(1);
        expect(component.questionScores()[101]).toBe(2);

        component.backToOverview();
        expect(component.state()).toBe('OVERVIEW');
        expect(component.reviewSession()).toBeNull();
        expect(component.reviewQuestions()).toEqual([]);
    });

    it('should reset the previous course quiz when the route switches to another course', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockImplementation((courseId: number) => of(courseId === 1 ? mockSession : null));
        const pastSpy = vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([]));

        component.ngOnInit();
        component.onSelectedAnswerOptionsChange(101, [{ id: 201 } as AnswerOption]);
        expect(component.state()).toBe('QUIZ');

        paramMap.next(convertToParamMap({ courseId: '2' }));

        expect(component.activeCourseId()).toBe(2);
        expect(component.state()).toBe('OVERVIEW');
        expect(component.currentSession()).toBeNull();
        expect(component.activeQuestions()).toEqual([]);
        expect(component.selectedAnswerOptions()).toEqual({});
        expect(pastSpy).toHaveBeenCalledWith(2);
    });

    it('should resume the session of the selected row instead of the latest one', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary]));
        const resumeSpy = vi.spyOn(practiceQuizService, 'resumeSession').mockReturnValue(of(mockSession));

        component.ngOnInit();
        component.onSelectedAnswerOptionsChange(101, [{ id: 201 } as AnswerOption]);
        component.resumeSession(42);

        expect(resumeSpy).toHaveBeenCalledWith(1, 42);
        expect(component.state()).toBe('QUIZ');
        expect(component.currentSession()).toEqual(mockSession);
        expect(component.selectedAnswerOptions()).toEqual({});
    });

    it('should label each question navigation button with its number and block cancelling while submitting', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(mockSession));
        fixture.detectChanges();
        component.isSubmitting.set(true);
        fixture.detectChanges();

        const navButtons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('.quiz-nav-step'));
        expect(navButtons.map((button) => button.getAttribute('aria-label'))).toEqual(['Question 1']);
        const cancelButtons = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).filter((button) => button.textContent?.trim() === 'Cancel');
        expect(cancelButtons).toHaveLength(2);
        expect(cancelButtons.every((button) => button.disabled)).toBe(true);

        // Even if leaving is triggered, a pending submission keeps the quiz on screen
        component.backToOverview();
        expect(component.state()).toBe('QUIZ');
    });

    it('should clear a failed submission error when returning to the overview', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(mockSession));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([]));
        vi.spyOn(practiceQuizService, 'submitSession').mockReturnValue(throwError(() => ({})));
        component.ngOnInit();
        component.submitQuiz();
        expect(component.errorMessageKey()).not.toBeNull();

        component.backToOverview();

        expect(component.state()).toBe('OVERVIEW');
        expect(component.errorMessageKey()).toBeNull();
    });

    it('should keep the review open while a new quiz from Practice Again is still loading', () => {
        const pendingStart = new Subject<PracticeSessionDTO>();
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([mockSummary]));
        vi.spyOn(practiceQuizService, 'getSessionReview').mockReturnValue(of(mockReview));
        vi.spyOn(practiceQuizService, 'startSession').mockReturnValue(pendingStart);
        fixture.detectChanges();
        component.openReview(42);
        component.startNewQuiz();
        fixture.detectChanges();

        const backButtons = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).filter((button) => button.textContent?.trim() === 'Back to Overview');
        expect(backButtons).toHaveLength(2);
        expect(backButtons.every((button) => button.disabled)).toBe(true);

        // Leaving is ignored, so the delayed response cannot replace a quiz started later
        component.backToOverview();
        expect(component.state()).toBe('REVIEW');
        expect(component.isLoading()).toBe(true);

        pendingStart.next(mockSession);
        expect(component.state()).toBe('QUIZ');
        expect(component.currentSession()).toEqual(mockSession);
    });

    it('should cancel pending requests of the previous course when the route switches to another course', () => {
        const pendingStart = new Subject<PracticeSessionDTO>();
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([]));
        vi.spyOn(practiceQuizService, 'startSession').mockReturnValue(pendingStart);

        component.ngOnInit();
        component.startNewQuiz();
        expect(component.isLoading()).toBe(true);
        expect(pendingStart.observed).toBe(true);

        paramMap.next(convertToParamMap({ courseId: '2' }));

        expect(pendingStart.observed).toBe(false);
        pendingStart.next(mockSession);
        expect(component.activeCourseId()).toBe(2);
        expect(component.state()).toBe('OVERVIEW');
        expect(component.currentSession()).toBeNull();
        expect(component.isLoading()).toBe(false);
    });

    it('uses the localized reason from the server when practice fails', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(of(null));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(of([]));
        vi.spyOn(practiceQuizService, 'startSession').mockReturnValue(
            throwError(() => ({ error: { title: 'This practice session has already been completed', message: 'error.sessionAlreadyCompleted' } })),
        );

        fixture.detectChanges();
        component.startNewQuiz();

        expect(component.state()).toBe('OVERVIEW');
        expect(component.isLoading()).toBe(false);
        expect(component.errorMessageKey()).toBe('error.sessionAlreadyCompleted');
        TestBed.inject(TranslateService).use('de');
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Dieses Übungsquiz wurde bereits abgeschlossen.');
    });

    it('falls back to the localized operation message for an unknown or missing error key', () => {
        vi.spyOn(practiceQuizService, 'getCurrentSession').mockReturnValue(throwError(() => ({})));
        vi.spyOn(practiceQuizService, 'getPastSessions').mockReturnValue(throwError(() => ({ error: { message: 'error.unknownServerKey' } })));

        component.ngOnInit();
        expect(component.errorMessageKey()).toBe('artemisApp.courseOverview.practiceQuiz.errors.history');

        component.setupQuizSession(mockSession);
        vi.spyOn(practiceQuizService, 'submitSession').mockReturnValue(throwError(() => ({})));
        component.submitQuiz();
        expect(component.isSubmitting()).toBe(false);
        expect(component.state()).toBe('QUIZ');
        expect(component.errorMessageKey()).toBe('artemisApp.courseOverview.practiceQuiz.errors.submit');

        vi.spyOn(practiceQuizService, 'getSessionReview').mockReturnValue(throwError(() => ({})));
        component.openReview(42);
        expect(component.isLoading()).toBe(false);
        expect(component.state()).toBe('QUIZ');
    });

    it('should shuffle answer options through the quiz service when a quiz starts', () => {
        const randomizeSpy = vi.spyOn(TestBed.inject(ArtemisQuizService), 'randomizeOrder');

        component.setupQuizSession(mockSession);

        expect(randomizeSpy).toHaveBeenCalledWith(component.activeQuestions(), false);
        expect(component.activeQuestions()[0].randomizeOrder).toBe(true);
        expect(
            component
                .activeQuestions()[0]
                .answerOptions?.map((option) => option.id)
                .sort(),
        ).toEqual([201, 202]);
    });
});
