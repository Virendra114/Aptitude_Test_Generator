from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from functools import wraps
import requests
import json
from datetime import datetime
import hashlib
import PyPDF2
import re
import io

from docx import Document
import os
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'your-secret-key-change-this-in-production')

# Airtable Configuration
AIRTABLE_BASE_ID = os.getenv('AIRTABLE_BASE_ID')
AIRTABLE_TOKEN = os.getenv('AIRTABLE_TOKEN')
AIRTABLE_URL = f'https://api.airtable.com/v0/{AIRTABLE_BASE_ID}'

headers = {
    'Authorization': f'Bearer {AIRTABLE_TOKEN}',
    'Content-Type': 'application/json'
}

def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_email' not in session:
            return redirect(url_for('index'))
        return f(*args, **kwargs)
    return decorated_function

def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_email' not in session or session.get('role') != 'admin':
            return jsonify({'error': 'Admin access required'}), 403
        return f(*args, **kwargs)
    return decorated_function




def extract_questions_flexible(file_content, file_type='pdf'):
    """
    Extracts questions from PDF or DOCX with format:
    Q<number> <question text>
    A. <option A text>
    B. <option B text>
    C. <option C text>
    D. <option D text>
    Answer: <correct option letter>
    """
    try:
        full_text = ""
        
        if file_type == 'pdf':
            pdf_reader = PyPDF2.PdfReader(file_content)
            for page in pdf_reader.pages:
                full_text += page.extract_text() + "\n"
        elif file_type == 'docx':
            doc = Document(file_content)
            for para in doc.paragraphs:
                full_text += para.text + "\n"
            for table in doc.tables:
                for row in table.rows:
                    for cell in row.cells:
                        full_text += cell.text + "\n"
        else:
            return []

        # Normalize text
        full_text = re.sub(r'\r', '', full_text)
        full_text = re.sub(r'\n+', '\n', full_text)

        questions = []

        # Split by Q followed by number
        # This regex finds Q followed by digits and captures everything until the next Q<number> or end
        question_pattern = r'Q\d+\s*(.*?)(?=Q\d+|$)'
        question_blocks = re.findall(question_pattern, full_text, re.DOTALL)

        for block in question_blocks:
            if not block.strip():
                continue

            # Extract question text (from start until "A.")
            question_match = re.search(r'^(.*?)A\.', block, re.DOTALL)
            if not question_match:
                continue
            question_text = ' '.join(question_match.group(1).strip().split())

            # Extract Option A (from "A." until "B.")
            opt_a_match = re.search(r'A\.\s*(.*?)B\.', block, re.DOTALL)
            opt_a = ' '.join(opt_a_match.group(1).strip().split()) if opt_a_match else ""

            # Extract Option B (from "B." until "C.")
            opt_b_match = re.search(r'B\.\s*(.*?)C\.', block, re.DOTALL)
            opt_b = ' '.join(opt_b_match.group(1).strip().split()) if opt_b_match else ""

            # Extract Option C (from "C." until "D.")
            opt_c_match = re.search(r'C\.\s*(.*?)D\.', block, re.DOTALL)
            opt_c = ' '.join(opt_c_match.group(1).strip().split()) if opt_c_match else ""

            # Extract Option D (from "D." until end of block)
            opt_d_match = re.search(r'D\.\s*(.*?)Answer\:', block, re.DOTALL)
            opt_d = ' '.join(opt_d_match.group(1).strip().split()) if opt_d_match else ""

           # Extract Correct Answer: starts after "Answer:" until the next Q<number> or end of block
            correct_match = re.search(r'Answer[:\s]*(.*?)(?=Q\d+|$)', block, re.IGNORECASE | re.DOTALL)
            correct_option = correct_match.group(1).strip().upper() if correct_match else ""

            # Only add if we have all required fields
            if question_text and opt_a and opt_b and opt_c and opt_d:
                questions.append({
                    'Question': question_text,
                    'OptionA': opt_a,
                    'OptionB': opt_b,
                    'OptionC': opt_c,
                    'OptionD': opt_d,
                    'CorrectOption': correct_option,       # No answer provided
                    'Difficulty': "Easy",      # Default Easy
                    'Profile': "Aptitude"
                })

        return questions

    except Exception as e:
        print(f"File extraction error: {e}")
        return []


@app.route('/')
def index():
    if 'user_email' in session:
        if session.get('role') == 'admin':
            return redirect(url_for('admin_dashboard'))
        else:
            return redirect(url_for('user_dashboard'))
    return render_template('index.html')

@app.route('/signup', methods=['POST'])
def signup():
    data = request.json
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    profile = data.get('profile', 'General')
    
    filter_formula = f'{{Email}}="{email}"'
    url = f'{AIRTABLE_URL}/Users'
    params = {'filterByFormula': filter_formula}
    response = requests.get(url, headers=headers, params=params)
    
    if response.json().get('records'):
        return jsonify({'error': 'User already exists'}), 400
    
    user_data = {
        'records': [{
            'fields': {
                'Name': name,
                'Email': email,
                'Password': hash_password(password),
                'Role': 'user',
                'Profile': profile
            }
        }]
    }
    
    response = requests.post(f'{AIRTABLE_URL}/Users', headers=headers, json=user_data)
    
    if response.status_code == 200:
        return jsonify({'success': True, 'message': 'Account created successfully'})
    else:
        return jsonify({'error': 'Failed to create account'}), 500

@app.route('/api/create-user', methods=['POST'])
@login_required
@admin_required
def create_user():
    """Admin creates a new user"""
    data = request.json
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    profile = data.get('profile', 'General')
    
    # Check if user exists
    filter_formula = f'{{Email}}="{email}"'
    url = f'{AIRTABLE_URL}/Users'
    params = {'filterByFormula': filter_formula}
    response = requests.get(url, headers=headers, params=params)
    
    if response.json().get('records'):
        return jsonify({'error': 'User already exists'}), 400

    # Create new user
    user_data = {
        'records': [{
            'fields': {
                'Name': name,
                'Email': email,
                'Password': hash_password(password),
                'Role': 'user',
                'Profile': profile
            }
        }]
    }
    
    response = requests.post(f'{AIRTABLE_URL}/Users', headers=headers, json=user_data)
    
    if response.status_code == 200:
        return jsonify({'success': True, 'message': 'User created successfully', 'data': response.json()})
    else:
        return jsonify({'error': 'Failed to create user'}), 500

def batch_insert_airtable(records, table_name):
    chunk_size = 10  # Airtable limit per request
    for i in range(0, len(records), chunk_size):
        batch_data = {'records': records[i:i+chunk_size]}
        response = requests.post(f'{AIRTABLE_URL}/{table_name}', headers=headers, json=batch_data)
        if response.status_code != 200:
            print("Airtable Error:", response.text)
            return False
    return True

@app.route('/api/upload-pdf-questions', methods=['POST'])
@login_required
@admin_required
def upload_pdf_questions():
    try:
        # Accept both PDF and DOCX files
        if 'pdfFile' not in request.files:
            return jsonify({'error': 'No file uploaded'}), 400
        
        file = request.files['pdfFile']
        user_email = request.form.get('userEmail')
        profile = request.form.get('profile')
        num_questions = int(request.form.get('numQuestions', 10))
        time_limit = int(request.form.get('timeLimit', 15))
        
        if not user_email or not profile:
            return jsonify({'error': 'User email and profile are required'}), 400
        
        # Determine file type
        filename = file.filename.lower()
        if filename.endswith('.pdf'):
            file_type = 'pdf'
        elif filename.endswith('.docx'):
            file_type = 'docx'
        else:
            return jsonify({'error': 'Only PDF and DOCX files are supported'}), 400
        
        try:
            # Extract questions from file
            questions = extract_questions_flexible(file, file_type)
        except Exception as e:
            return jsonify({'error': f'Failed to read {file_type.upper()}: {str(e)}'}), 400

        if not questions:
            return jsonify({'error': 'No questions found in file. Please check the format.'}), 400

        # Prepare Airtable records
        airtable_records = []
        for q in questions:
           airtable_records.append({
    'fields': {
        'Question': q.get('Question', ''),
        'OptionA': q.get('OptionA', ''),
        'OptionB': q.get('OptionB', ''),
        'OptionC': q.get('OptionC', ''),
        'OptionD': q.get('OptionD', ''),
        'CorrectOption': q.get('CorrectOption', ''),
        'Profile': profile,
        'Difficulty': q.get('Difficulty', 'Medium')
    }
})

        
        # Batch insert into Airtable
        if not batch_insert_airtable(airtable_records, 'Questions'):
            return jsonify({'error': 'Failed to save questions to Airtable'}), 500
        
        # Assign test
        test_data = {
            'records': [{
                'fields': {
                    'AssignedTo': user_email,
                    'TestProfile': profile,
                    'NumQuestions': min(num_questions, len(questions)),
                    'TimeLimit': time_limit,
                    'AssignedBy': session.get('user_email'),
                    'AssignedAt': datetime.now().isoformat()
                }
            }]
        }
        test_response = requests.post(f'{AIRTABLE_URL}/AssignedTests', headers=headers, json=test_data)
        if test_response.status_code != 200:
            return jsonify({'error': 'Failed to assign test', 'details': test_response.text}), 500
        
        return jsonify({
            'success': True,
            'message': f'Successfully uploaded {len(questions)} questions and assigned test to {user_email}',
            'questionsCount': len(questions)
        })
        
    except Exception as e:
        print(f"Error in upload file: {str(e)}")
        return jsonify({'error': f'Failed to process file: {str(e)}'}), 500


@app.route('/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email')
    password = data.get('password')
    
    filter_formula = f'{{Email}}="{email}"'
    url = f'{AIRTABLE_URL}/Users'
    params = {'filterByFormula': filter_formula}
    response = requests.get(url, headers=headers, params=params)
    
    records = response.json().get('records', [])
    
    if not records:
        return jsonify({'error': 'User not found'}), 404
    
    user = records[0]['fields']
    
    if user.get('Password') == hash_password(password):
        session['user_email'] = email
        session['user_name'] = user.get('Name')
        session['role'] = user.get('Role')
        session['profile'] = user.get('Profile')
        
        return jsonify({
            'success': True,
            'role': user.get('Role'),
            'name': user.get('Name')
        })
    else:
        return jsonify({'error': 'Invalid password'}), 401

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('index'))

@app.route('/admin/dashboard')
@login_required
@admin_required
def admin_dashboard():
    return render_template('admin_dashboard.html')

@app.route('/user/dashboard')
@login_required
def user_dashboard():
    return render_template('user_dashboard.html')

@app.route('/api/questions', methods=['GET'])
@login_required
@admin_required
def get_questions():
    url = f'{AIRTABLE_URL}/Questions'
    response = requests.get(url, headers=headers)
    return jsonify(response.json())

@app.route('/api/questions', methods=['POST'])
@login_required
@admin_required
def create_question():
    data = request.json
    
    question_data = {
        'records': [{
            'fields': {
                'Question': data.get('question'),
                'OptionA': data.get('optionA'),
                'OptionB': data.get('optionB'),
                'OptionC': data.get('optionC'),
                'OptionD': data.get('optionD'),
                'CorrectOption': data.get('correctOption'),
                'Profile': data.get('profile', 'General'),
                'Difficulty': data.get('difficulty', 'Medium')
            }
        }]
    }
    
    response = requests.post(f'{AIRTABLE_URL}/Questions', headers=headers, json=question_data)
    return jsonify(response.json())

@app.route('/api/questions/<record_id>', methods=['DELETE'])
@login_required
@admin_required
def delete_question(record_id):
    url = f'{AIRTABLE_URL}/Questions/{record_id}'
    response = requests.delete(url, headers=headers)
    return jsonify({'success': True})

@app.route('/api/assign-test', methods=['POST'])
@login_required
@admin_required
def assign_test():
    data = request.json
    test_profile = data.get('testProfile')
    num_questions = int(data.get('numQuestions', 5))
    
    # Check if enough questions are available for this profile
    filter_formula = f'{{Profile}}="{test_profile}"'
    url = f'{AIRTABLE_URL}/Questions'
    params = {'filterByFormula': filter_formula}
    questions_response = requests.get(url, headers=headers, params=params)
    
    if questions_response.status_code == 200:
        available_questions = questions_response.json().get('records', [])
        available_count = len(available_questions)
        
        if available_count < num_questions:
            return jsonify({
                'error': f'Not enough questions available. Only {available_count} questions found for {test_profile}, but {num_questions} requested.',
                'available': available_count,
                'requested': num_questions
            }), 400
    else:
        return jsonify({'error': 'Failed to check question availability'}), 500
    
    # Proceed with assignment if validation passes
    test_data = {
        'records': [{
            'fields': {
                'AssignedTo': data.get('assignedTo'),
                'TestProfile': test_profile,
                'NumQuestions': num_questions,
                'TimeLimit': int(data.get('timeLimit', 15)),
                'AssignedBy': session.get('user_email'),
                'AssignedAt': datetime.now().isoformat()
            }
        }]
    }
    
    response = requests.post(f'{AIRTABLE_URL}/AssignedTests', headers=headers, json=test_data)
    
    if response.status_code == 200:
        return jsonify({
            'success': True,
            'message': f'Test assigned successfully with {num_questions} questions from {available_count} available',
            'data': response.json()
        })
    else:
        return jsonify({'error': 'Failed to assign test'}), 500

@app.route('/api/my-tests')
@login_required
def get_my_tests():
    email = session.get('user_email')
    filter_formula = f'{{AssignedTo}}="{email}"'
    url = f'{AIRTABLE_URL}/AssignedTests'
    params = {'filterByFormula': filter_formula}
    response = requests.get(url, headers=headers, params=params)
    return jsonify(response.json())

@app.route('/api/assigned-tests')
@login_required
@admin_required
def get_all_assigned_tests():
    """Get all assigned tests for admin view"""
    url = f'{AIRTABLE_URL}/AssignedTests'
    response = requests.get(url, headers=headers)
    return jsonify(response.json())

@app.route('/api/assigned-tests/<record_id>', methods=['DELETE'])
@login_required
@admin_required
def delete_assigned_test(record_id):
    """Delete an assigned test"""
    url = f'{AIRTABLE_URL}/AssignedTests/{record_id}'
    response = requests.delete(url, headers=headers)
    if response.status_code == 200:
        return jsonify({'success': True, 'message': 'Assigned test deleted successfully'})
    else:
        return jsonify({'error': 'Failed to delete assigned test'}), 500

@app.route('/api/test-questions/<test_profile>')
@login_required
def get_test_questions(test_profile):
    filter_formula = f'{{Profile}}="{test_profile}"'
    url = f'{AIRTABLE_URL}/Questions'
    params = {'filterByFormula': filter_formula}
    response = requests.get(url, headers=headers, params=params)
    return jsonify(response.json())

@app.route('/api/submit-test', methods=['POST'])
@login_required
def submit_test():
    data = request.json
    
    result_data = {
        'records': [{
            'fields': {
                'UserEmail': session.get('user_email'),
                'TestProfile': data.get('testProfile'),
                'Score': int(data.get('score')),
                'TotalQuestions': int(data.get('totalQuestions')),
                'Percentage': float(data.get('percentage')),
                'TimeTaken': data.get('timeTaken'),
                'AnswersJSON': json.dumps(data.get('answers')),
                'SubmittedAt': datetime.now().isoformat()
            }
        }]
    }
    
    response = requests.post(f'{AIRTABLE_URL}/TestResults', headers=headers, json=result_data)
    
    if response.status_code == 200:
        return jsonify({'success': True, 'message': 'Test submitted successfully'})
    else:
        return jsonify({'error': 'Failed to submit test', 'details': response.json()}), 500

@app.route('/api/results')
@login_required
def get_results():
    if session.get('role') == 'admin':
        url = f'{AIRTABLE_URL}/TestResults'
        response = requests.get(url, headers=headers)
    else:
        email = session.get('user_email')
        filter_formula = f'{{UserEmail}}="{email}"'
        url = f'{AIRTABLE_URL}/TestResults'
        params = {'filterByFormula': filter_formula}
        response = requests.get(url, headers=headers, params=params)
    return jsonify(response.json())

@app.route('/api/users')
@login_required
@admin_required
def get_users():
    url = f'{AIRTABLE_URL}/Users'
    response = requests.get(url, headers=headers)
    return jsonify(response.json())

@app.route('/api/overview')
@login_required
@admin_required
def get_overview():
    questions_url = f'{AIRTABLE_URL}/Questions'
    users_url = f'{AIRTABLE_URL}/Users'
    results_url = f'{AIRTABLE_URL}/TestResults'
    
    questions = requests.get(questions_url, headers=headers).json()
    users = requests.get(users_url, headers=headers).json()
    results = requests.get(results_url, headers=headers).json()
    
    return jsonify({
        'questions': questions,
        'users': users,
        'results': results
    })

if __name__ == '__main__':
    app.run(debug=True)