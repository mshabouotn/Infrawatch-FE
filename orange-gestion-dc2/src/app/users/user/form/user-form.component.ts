import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { UserService } from '../../services/user.service';
import { User } from '../../user.model';
import { AuthService } from '../../../auth/services/auth.service';
import { SalleService } from '../../../datacenter/services/salle.service';
import { Salle } from '../../../datacenter/models/salle.model';


@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-form.component.html',
  styleUrl: './user-form.component.scss'
})
export class UserFormComponent implements OnInit {
  private userService = inject(UserService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private authService = inject(AuthService);
  private salleService = inject(SalleService);


  userId = signal<number | null>(null);
  isEditMode = signal(false);
  loading = signal(false);
  submitLoading = signal(false);
  showPassword = signal(false);
  oldRole = signal<'ADMIN' | 'RESPONSABLE' | 'VISITEUR' | 'RESPONSABLE_ENVIRONNEMENT' | null>(null);
  sallesResponsable = signal<Salle[]>([]);


  togglePasswordVisibility(): void {
    this.showPassword.set(!this.showPassword());
  }


  user = signal<User>({
    fullName: '',
    email: '',
    password: '',
    role: 'RESPONSABLE',
    enabled: true
  });



  // Erreurs de validation
  emailError = signal<string>('');
  passwordError = signal<string>('');

 ngOnInit(): void {
  const id = this.route.snapshot.paramMap.get('id');

  if (id) {
    this.userId.set(+id);
    this.isEditMode.set(true);
    this.loadUser(+id);
  } else {

    this.resetForm();
  }
}

resetForm(): void {
  this.userId.set(null);
  this.isEditMode.set(false);
  this.user.set({
    fullName: '',
    email: '',
    password: '',
    role: 'RESPONSABLE',
    enabled: true
  });
  this.emailError.set('');
  this.passwordError.set('');
}

  getConnectedUserEmail(): string | null {
  const token = this.authService.getToken();
  if (!token) return null;

  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.sub || payload.email || null;
  } catch {
    return null;
  }
}



  loadUser(id: number): void {
    this.loading.set(true);
    this.userService.findById(id).subscribe({
      next: (data) => {
        this.oldRole.set(data.role);
        this.user.set({ ...data, password: '' });
        this.loading.set(false);

        if (data.role === 'RESPONSABLE' || data.role === 'RESPONSABLE_ENVIRONNEMENT') {
          this.loadSallesOfUser(id);
        }
      },
      error: () => {
        this.loading.set(false);
        alert('Erreur lors du chargement de l\'utilisateur');
        this.router.navigate(['/users']);
      }
    });
  }

  private loadSallesOfUser(userId: number): void {
    this.salleService.findAll().subscribe({
      next: (salles) => {
        const siennes = salles.filter(s =>
          s.responsables?.some(r => r.id === userId)
        );
        this.sallesResponsable.set(siennes);
      },
      error: (err) => console.error('Erreur chargement salles:', err)
    });
  }

  validateEmail(email: string): boolean {
    if (!email) {
      this.emailError.set('L\'email est requis');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      this.emailError.set('Format d\'email invalide');
      return false;
    }
    this.emailError.set('');
    return true;
  }

  validatePassword(password: string): boolean {
    if (!this.isEditMode() && !password) {
      this.passwordError.set('Le mot de passe est requis');
      return false;
    }
    if (password && password.length < 4) {
      this.passwordError.set('Le mot de passe doit contenir au moins 4 caractères');
      return false;
    }
    this.passwordError.set('');
    return true;
  }

  onSubmit(): void {
    const userData = this.user();

    // Validation
    const isEmailValid = this.validateEmail(userData.email);
    const isPasswordValid = this.validatePassword(userData.password || '');

    if (!userData.fullName) {
      alert('Veuillez remplir tous les champs obligatoires');
      return;
    }

    if (!isEmailValid || !isPasswordValid) {
      return;
    }

    this.submitLoading.set(true);

    const payload = { ...userData, email: userData.email.trim().toLowerCase() };
    const request = this.isEditMode() && this.userId()
      ? this.userService.update(this.userId()!, payload)
      : this.userService.create(payload);

    request.subscribe({
  next: () => {
    this.submitLoading.set(false);

    const previousRole = this.oldRole();
    const newRole = this.user().role;

    const connectedEmail = this.getConnectedUserEmail();
    const editedEmail = this.user().email;

    const isEditingSelf = connectedEmail === editedEmail;
    if (
      isEditingSelf &&
      previousRole === 'ADMIN' &&
      newRole !== 'ADMIN'
    ) {
      this.authService.logout(); //  logout seulement ici
      return;
    }

    // sinon comportement normal
    this.router.navigate(['/users']);
  },
  error: () => {
    this.submitLoading.set(false);
    alert('Erreur lors de l\'enregistrement');
  }
});

  }

  cancel(): void {
    this.resetForm();
    this.router.navigate(['/users']);
  }

  updateField(field: keyof User, value: any): void {
    this.user.update(u => ({ ...u, [field]: value }));

    // Validation en temps réel
    if (field === 'email') {
      this.validateEmail(value);
    }
    if (field === 'password') {
      this.validatePassword(value);
    }
  }
}
