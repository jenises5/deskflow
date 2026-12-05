from fastapi import FastAPI

app = FastAPI(
    title="DeskFlow API",
    description="IT Helpdesk Ticketing System",
    version="1.0.0"
)


@app.get("/")
def root():
    return {"message": "Welcome to DeskFlow API"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}