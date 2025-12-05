let currentTest = null;
let currentQuestionIndex = 0;
let userAnswers = [];
let timeLeft = 15;
let timerInterval = null;
let testStartTime = null;
let completedTests = new Set();

// Show different sections
function showUserSection(sectionId) {
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => section.style.display = 'none');

    document.getElementById(sectionId).style.display = 'block';

    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => item.classList.remove('active'));
    
    // Find and activate the clicked nav item
    const navLinks = document.querySelectorAll('.nav-item');
    navLinks.forEach(link => {
        if (link.textContent.includes(sectionId === 'mytests' ? 'My Tests' : 'Test History')) {
            link.classList.add('active');
        }
    });

    if (sectionId === 'mytests') {
        loadMyTests();
    } else if (sectionId === 'history') {
        loadHistory();
    }
}

// Load My Tests
async function loadMyTests() {
    try {
        const [assignedResponse, resultsResponse] = await Promise.all([
            fetch('/api/my-tests'),
            fetch('/api/results')
        ]);

        const assignedData = await assignedResponse.json();
        const resultsData = await resultsResponse.json();

        // Get completed test profiles
        completedTests.clear();
        if (resultsData.records) {
            resultsData.records.forEach(result => {
                completedTests.add(result.fields.TestProfile);
            });
        }

        const testsGrid = document.getElementById('testsGrid');
        const noTests = document.getElementById('noTests');

        testsGrid.innerHTML = '';

        if (assignedData.records && assignedData.records.length > 0) {
            noTests.style.display = 'none';
            testsGrid.style.display = 'grid';

            assignedData.records.forEach(record => {
                const fields = record.fields;
                const isCompleted = completedTests.has(fields.TestProfile);

                const card = document.createElement('div');
                card.className = 'test-card';
                card.style.cssText = `
                    background: white;
                    border-radius: 12px;
                    padding: 24px;
                    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
                    border: 1px solid #e2e8f0;
                    transition: all 0.3s ease;
                    display: flex;
                    flex-direction: column;
                `;

                if (isCompleted) {
                    card.innerHTML = `
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
                            <div>
                                <h3 style="margin: 0; font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 4px;">
                                    ${fields.TestProfile}
                                </h3>
                                <p style="margin: 0; font-size: 13px; color: #94a3b8;">Test Assessment</p>
                            </div>
                            <span style="
                                background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                                color: white;
                                padding: 6px 14px;
                                border-radius: 20px;
                                font-size: 12px;
                                font-weight: 600;
                                display: flex;
                                align-items: center;
                                gap: 4px;
                            ">✅ Completed</span>
                        </div>

                        <div style="
                            display: grid;
                            grid-template-columns: repeat(2, 1fr);
                            gap: 12px;
                            margin-bottom: 20px;
                        ">
                            <div style="
                                background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
                                padding: 14px;
                                border-radius: 8px;
                                border-left: 3px solid #0284c7;
                            ">
                                <div style="font-size: 12px; color: #0c4a6e; font-weight: 500; margin-bottom: 4px;">Questions</div>
                                <div style="font-size: 20px; font-weight: 700; color: #0c4a6e;">${fields.NumQuestions}</div>
                            </div>
                            <div style="
                                background: linear-gradient(135deg, #fdf2f8 0%, #fce7f3 100%);
                                padding: 14px;
                                border-radius: 8px;
                                border-left: 3px solid #ec4899;
                            ">
                                <div style="font-size: 12px; color: #831843; font-weight: 500; margin-bottom: 4px;">Time/Question</div>
                                <div style="font-size: 20px; font-weight: 700; color: #831843;">${fields.TimeLimit}s</div>
                            </div>
                        </div>

                        <div style="
                            background: #f8fafc;
                            padding: 12px;
                            border-radius: 8px;
                            font-size: 12px;
                            color: #475569;
                            border-left: 2px solid #cbd5e1;
                        ">
                            <strong>Assigned:</strong> ${new Date(fields.AssignedAt).toLocaleString("en-GB", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit"
                            })}
                        </div>
                    `;
                    card.style.opacity = '0.9';
                } else {
                    card.innerHTML = `
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
                            <div>
                                <h3 style="margin: 0; font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 4px;">
                                    ${fields.TestProfile}
                                </h3>
                                <p style="margin: 0; font-size: 13px; color: #94a3b8;">Test Assessment</p>
                            </div>
                            <span style="
                                background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
                                color: white;
                                padding: 6px 14px;
                                border-radius: 20px;
                                font-size: 12px;
                                font-weight: 600;
                                display: flex;
                                align-items: center;
                                gap: 4px;
                            ">⏳ Pending</span>
                        </div>

                        <div style="
                            display: grid;
                            grid-template-columns: repeat(2, 1fr);
                            gap: 12px;
                            margin-bottom: 20px;
                        ">
                            <div style="
                                background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
                                padding: 14px;
                                border-radius: 8px;
                                border-left: 3px solid #0284c7;
                            ">
                                <div style="font-size: 12px; color: #0c4a6e; font-weight: 500; margin-bottom: 4px;">Questions</div>
                                <div style="font-size: 20px; font-weight: 700; color: #0c4a6e;">${fields.NumQuestions}</div>
                            </div>
                            <div style="
                                background: linear-gradient(135deg, #fdf2f8 0%, #fce7f3 100%);
                                padding: 14px;
                                border-radius: 8px;
                                border-left: 3px solid #ec4899;
                            ">
                                <div style="font-size: 12px; color: #831843; font-weight: 500; margin-bottom: 4px;">Time/Question</div>
                                <div style="font-size: 20px; font-weight: 700; color: #831843;">${fields.TimeLimit}s</div>
                            </div>
                        </div>

                        <div style="
                            background: #f8fafc;
                            padding: 12px;
                            border-radius: 8px;
                            font-size: 12px;
                            color: #475569;
                            border-left: 2px solid #cbd5e1;
                            margin-bottom: 16px;
                        ">
                            <strong>Assigned:</strong> ${new Date(fields.AssignedAt).toLocaleString("en-GB", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit"
                            })}
                        </div>

                        <button onclick="startTest('${fields.TestProfile}', ${fields.NumQuestions}, ${fields.TimeLimit})" style="
                            width: 100%;
                            padding: 12px 16px;
                            background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
                            color: white;
                            border: none;
                            border-radius: 8px;
                            font-weight: 600;
                            font-size: 14px;
                            cursor: pointer;
                            transition: all 0.3s ease;
                            box-shadow: 0 2px 4px rgba(59, 130, 246, 0.3);
                        " onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 4px 8px rgba(59, 130, 246, 0.4)'" onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 2px 4px rgba(59, 130, 246, 0.3)'">
                            🚀 Start Test Now
                        </button>
                    `;
                }

                card.onmouseover = function() {
                    if (!isCompleted) {
                        this.style.boxShadow = '0 8px 16px rgba(0, 0, 0, 0.1)';
                        this.style.transform = 'translateY(-4px)';
                    }
                };
                card.onmouseout = function() {
                    this.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.08)';
                    this.style.transform = 'translateY(0)';
                };

                testsGrid.appendChild(card);
            });
        } else {
            noTests.style.display = 'block';
            testsGrid.style.display = 'none';
        }
    } catch (error) {
        console.error('Error loading tests:', error);
    }
}

// Start Test
async function startTest(profile, numQuestions, timeLimit) {
    // Double check if test is already completed
    if (completedTests.has(profile)) {
        alert('You have already completed this test!');
        return;
    }

    try {
        const response = await fetch(`/api/test-questions/${profile}`);
        const data = await response.json();

        if (!data.records || data.records.length === 0) {
            alert('No questions available for this test profile');
            return;
        }

        // Shuffle and select questions
        const shuffled = data.records.sort(() => Math.random() - 0.5);
        const selectedQuestions = shuffled.slice(0, Math.min(numQuestions, shuffled.length));

        currentTest = {
            profile: profile,
            questions: selectedQuestions,
            timeLimit: timeLimit,
            numQuestions: numQuestions
        };

        currentQuestionIndex = 0;
        userAnswers = [];
        testStartTime = Date.now();

        document.getElementById('testModal').style.display = 'block';
        document.getElementById('testTitle').textContent = `${profile} Test`;

        showQuestion();
    } catch (error) {
        console.error('Error starting test:', error);
        alert('Error loading test questions');
    }
}

// Show Question
function showQuestion() {
    if (currentQuestionIndex >= currentTest.questions.length) {
        finishTest();
        return;
    }

    const question = currentTest.questions[currentQuestionIndex];
    const fields = question.fields;

    document.getElementById('questionCounter').textContent =
        `Question ${currentQuestionIndex + 1} of ${currentTest.questions.length}`;

    document.getElementById('questionText').textContent = fields.Question;

    const optionsContainer = document.getElementById('optionsContainer');
    optionsContainer.innerHTML = '';

    ['A', 'B', 'C', 'D'].forEach(option => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.textContent = `${option}. ${fields['Option' + option]}`;
        btn.onclick = () => selectOption(option, btn);
        optionsContainer.appendChild(btn);
    });

    // Update progress bar
    const progress = ((currentQuestionIndex) / currentTest.questions.length) * 100;
    document.getElementById('progressBar').style.width = progress + '%';

    // Start timer
    startTimer();
}

// Select Option
function selectOption(option, btn) {
    // Remove previous selection
    document.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');

    // Store answer
    userAnswers[currentQuestionIndex] = option;
}

// Start Timer
function startTimer() {
    timeLeft = currentTest.timeLimit;
    updateTimerDisplay();

    if (timerInterval) {
        clearInterval(timerInterval);
    }

    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerDisplay();

        if (timeLeft <= 5) {
            document.getElementById('timer').classList.add('warning');
        }

        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            nextQuestion();
        }
    }, 1000);
}

// Update Timer Display
function updateTimerDisplay() {
    document.getElementById('timer').textContent = timeLeft + 's';
}

// Next Question
function nextQuestion() {
    if (timerInterval) {
        clearInterval(timerInterval);
    }

    // If no answer selected, record as null
    if (!userAnswers[currentQuestionIndex]) {
        userAnswers[currentQuestionIndex] = null;
    }

    currentQuestionIndex++;
    showQuestion();
}

// Finish Test
async function finishTest() {
    if (timerInterval) {
        clearInterval(timerInterval);
    }

    // Calculate score
    let score = 0;
    const answers = [];

    currentTest.questions.forEach((question, index) => {
        const correctAnswer = question.fields.CorrectOption;
        const userAnswer = userAnswers[index];
        const isCorrect = userAnswer === correctAnswer;

        if (isCorrect) {
            score++;
        }

        answers.push({
            question: question.fields.Question,
            optionA: question.fields.OptionA,
            optionB: question.fields.OptionB,
            optionC: question.fields.OptionC,
            optionD: question.fields.OptionD,
            userAnswer: userAnswer || 'No Answer',
            correctAnswer: correctAnswer,
            isCorrect: isCorrect
        });
    });

    const percentage = (score / currentTest.questions.length) * 100;
    const timeTaken = Math.floor((Date.now() - testStartTime) / 1000);

    // Submit results
    try {
        const response = await fetch('/api/submit-test', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                testProfile: currentTest.profile,
                score: score,
                totalQuestions: currentTest.questions.length,
                percentage: percentage,
                timeTaken: timeTaken + 's',
                answers: answers
            }),
        });

        if (response.ok) {
            // Add to completed tests
            completedTests.add(currentTest.profile);

            // Show results
            document.getElementById('testModal').style.display = 'none';
            showResults(score, currentTest.questions.length, percentage, timeTaken);
        } else {
            alert('Error submitting test results');
        }
    } catch (error) {
        console.error('Error submitting test:', error);
        alert('Error submitting test results');
    }
}

// Show Results
function showResults(score, total, percentage, timeTaken) {
    document.getElementById('finalScore').textContent = `${score}/${total}`;
    document.getElementById('finalPercentage').textContent = percentage.toFixed(2) + '%';
    document.getElementById('finalTime').textContent = timeTaken + 's';

    document.getElementById('resultsModal').style.display = 'block';
}

// Close Results Modal
function closeResultsModal() {
    document.getElementById('resultsModal').style.display = 'none';
    // Force refresh both sections
    setTimeout(() => {
        loadMyTests();
        loadHistory();
    }, 100);
}

// Load History
async function loadHistory() {
    try {
        const response = await fetch('/api/results');
        const data = await response.json();

        const tbody = document.getElementById('historyTableBody');
        tbody.innerHTML = '';

        if (data.records && data.records.length > 0) {
            // Sort by date (latest first)
            data.records.sort((a, b) => {
                return new Date(b.fields.SubmittedAt) - new Date(a.fields.SubmittedAt);
            });

            data.records.forEach(record => {
                const fields = record.fields;
                const row = document.createElement('tr');
                row.style.cursor = 'pointer';
                row.onclick = () => showTestDetails(fields);

                const passStatus = fields.Percentage >= 75 ? '✅ Pass' : '❌ Fail';
                const statusColor = fields.Percentage >= 75 ? '#10b981' : '#ef4444';

                row.innerHTML = `
                    <td>${fields.TestProfile}</td>
                    <td>${fields.Score}/${fields.TotalQuestions}</td>
                    <td style="color: ${statusColor}; font-weight: 600;">${fields.Percentage?.toFixed(2)}%</td>
                    <td>${fields.TimeTaken}</td>
                    <td>${new Date(fields.SubmittedAt).toLocaleString()}</td>
                    <td style="color: ${statusColor}; font-weight: 600;">${passStatus}</td>
                `;
                tbody.appendChild(row);
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">No test history found</td></tr>';
        }
    } catch (error) {
        console.error('Error loading history:', error);
    }
}

// Show Test Details
function showTestDetails(testData) {
    const answers = JSON.parse(testData.AnswersJSON || '[]');

    let answersHTML = '';
    answers.forEach((answer, index) => {
        const isCorrect = answer.isCorrect;
        const bgColor = isCorrect ? '#d1fae5' : '#fee2e2';
        const icon = isCorrect ? '✅' : '❌';
        const borderColor = isCorrect ? '#10b981' : '#ef4444';

        answersHTML += `
            <div style="background: ${bgColor}; padding: 20px; border-radius: 12px; margin-bottom: 16px; border-left: 4px solid ${borderColor};">
                <div style="display: flex; align-items: start; gap: 12px;">
                    <div style="font-size: 28px; flex-shrink: 0;">${icon}</div>
                    <div style="flex: 1;">
                        <div style="font-weight: 700; font-size: 16px; margin-bottom: 12px; color: #1e293b;">
                            Question ${index + 1}: ${answer.question}
                        </div>
                        <div style="background: white; padding: 12px; border-radius: 8px; margin-bottom: 8px;">
                            <div style="font-size: 14px; color: #64748b; margin-bottom: 6px;"><strong>Options:</strong></div>
                            <div style="font-size: 14px; color: #334155;">
                                <div>A. ${answer.optionA}</div>
                                <div>B. ${answer.optionB}</div>
                                <div>C. ${answer.optionC}</div>
                                <div>D. ${answer.optionD}</div>
                            </div>
                        </div>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px;">
                            <div style="background: white; padding: 10px; border-radius: 8px;">
                                <div style="font-size: 12px; color: #64748b; font-weight: 600;">Your Answer</div>
                                <div style="font-size: 16px; font-weight: 700; color: #1e293b;">${answer.userAnswer}</div>
                            </div>
                            <div style="background: white; padding: 10px; border-radius: 8px;">
                                <div style="font-size: 12px; color: #64748b; font-weight: 600;">Correct Answer</div>
                                <div style="font-size: 16px; font-weight: 700; color: #10b981;">${answer.correctAnswer}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    });

    const passStatus = testData.Percentage >= 75 ? '✅ PASS' : '❌ FAIL';
    const statusColor = testData.Percentage >= 75 ? '#10b981' : '#ef4444';

    const content = `
        <div style="max-height: 85vh; overflow-y: auto; display: flex; flex-direction: column;">
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 16px; color: white; margin-bottom: 24px; flex-shrink: 0;">
                <h2 style="margin: 0 0 20px 0; font-size: 28px;">📊 ${testData.TestProfile} Test - Detailed Results</h2>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 16px;">
                    <div style="text-align: center;">
                        <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px;">Score</div>
                        <div style="font-size: 32px; font-weight: 800;">${testData.Score}/${testData.TotalQuestions}</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px;">Percentage</div>
                        <div style="font-size: 32px; font-weight: 800;">${testData.Percentage?.toFixed(2)}%</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px;">Time Taken</div>
                        <div style="font-size: 32px; font-weight: 800;">${testData.TimeTaken}</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px;">Status</div>
                        <div style="font-size: 24px; font-weight: 800; color: ${statusColor}; background: white; padding: 8px; border-radius: 8px;">${passStatus}</div>
                    </div>
                </div>
            </div>
            
            <div style="flex: 1; overflow-y: auto; padding-right: 10px;">
                <h3 style="margin-bottom: 16px; font-size: 20px; color: #1e293b; position: sticky; top: 0; background: white; padding: 10px 0;">📝 Question-wise Analysis</h3>
                ${answersHTML}
            </div>
            
            <button class="btn-primary" onclick="closeTestDetailsModal()" style="width: 100%; margin-top: 20px; flex-shrink: 0;">Close</button>
        </div>
    `;

    document.getElementById('testDetailsContent').innerHTML = content;
    document.getElementById('testDetailsModal').style.display = 'block';
}

// Close Test Details Modal
function closeTestDetailsModal() {
    document.getElementById('testDetailsModal').style.display = 'none';
}

// Close modal when clicking outside
window.onclick = function (event) {
    const testModal = document.getElementById('testModal');
    const resultsModal = document.getElementById('resultsModal');
    const testDetailsModal = document.getElementById('testDetailsModal');

    if (event.target === resultsModal) {
        closeResultsModal();
    }
    if (event.target === testDetailsModal) {
        closeTestDetailsModal();
    }
}

// Load initial data when page loads - Auto-load My Tests on first login
window.addEventListener('load', function () {
    // Automatically trigger My Tests section on first load
    const myTestsLink = document.querySelector('a[onclick*="mytests"]');
    if (myTestsLink) {
        myTestsLink.click();
    }
});

// Also load immediately if document is already ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
        const myTestsLink = document.querySelector('a[onclick*="mytests"]');
        if (myTestsLink) {
            setTimeout(() => myTestsLink.click(), 100);
        }
    });
} else {
    const myTestsLink = document.querySelector('a[onclick*="mytests"]');
    if (myTestsLink) {
        setTimeout(() => myTestsLink.click(), 100);
    }
}