# TestMaster Pro

TestMaster Pro is a professional aptitude test management system designed to streamline the process of creating, assigning, and taking technical assessments. It features a robust admin panel for managing users and questions, and a user-friendly interface for candidates to take tests.

## Features

### Admin Portal
-   **Dashboard Overview**: View key statistics like total questions, users, tests completed, and average scores.
-   **User Management**: Create and view user accounts.
-   **Question Management**:
    -   Add questions manually with support for multiple profiles (Flutter, Python, Java, etc.).
    -   **Bulk Upload**: Upload questions from PDF or DOCX files.
-   **Test Assignment**: Assign tests to specific users with custom time limits and question counts.
-   **Results Tracking**: View detailed test results and performance metrics.

### User Portal
-   **Dashboard**: View assigned tests and past results.
-   **Test Interface**: Take timed assessments with a clean, distraction-free UI.
-   **Instant Feedback**: View scores and performance immediately after submission.

## Tech Stack

-   **Backend**: Python (Flask)
-   **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
-   **Database**: Airtable
-   **Document Processing**: PyPDF2, python-docx

## Installation

1.  **Clone the repository**
    ```bash
    git clone <repository-url>
    cd <project-directory>
    ```

2.  **Set up a virtual environment** (Recommended)
    ```bash
    python -m venv venv
    source venv/bin/activate  # On Windows: venv\Scripts\activate
    ```

3.  **Install dependencies**
    ```bash
    pip install -r requirements.txt
    ```

4.  **Configuration**
    Create a `.env` file in the root directory (or update `app.py` directly for development) with your Airtable credentials:
    ```env
    AIRTABLE_BASE_ID=your_base_id
    AIRTABLE_TOKEN=your_access_token
    SECRET_KEY=your_secret_key
    ```

## Usage

1.  **Run the application**
    ```bash
    python app.py
    ```

2.  **Access the application**
    Open your browser and navigate to `http://localhost:5000`.

3.  **Login**
    -   **Admin**: Use admin credentials to access the dashboard.
    -   **User**: Sign up or use provided credentials to take tests.

## Project Structure

```
├── app.py                  # Main Flask application
├── requirements.txt        # Python dependencies
├── static/
│   ├── style.css          # Global styles
│   ├── admin.js           # Admin dashboard logic
│   └── user.js            # User dashboard logic
├── templates/
│   ├── index.html         # Landing/Login page
│   ├── admin_dashboard.html # Admin interface
│   └── user_dashboard.html  # User interface
└── README.md               # Project documentation
```
# Aptitude_Test_Generator
