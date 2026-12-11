import mysql.connector

def get_connection():
    return mysql.connector.connect(
        host="localhost",
        user="root",
        password="",        # kosong kalau XAMPP default
        database="kantin_mahasiswa"
    )