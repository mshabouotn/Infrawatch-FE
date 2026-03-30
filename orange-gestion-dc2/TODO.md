# TODO - Server Form & Salle View Updates

## Completed Tasks:

### Step 1: Update serveur-form.component.ts ✅
- [x] Change RACK_U_COUNT from 47 to 42
- [x] Add installationType signal (INSTALLED/RESERVED)
- [x] Add logic to update UPosition states based on installation type
- [x] Update rackRows() to display U1 at bottom, U42 at top (reversed)
- [x] Add onInstallationTypeChange method
- [x] Add isServiceRequired method
- [x] Update isFormValid to require service when INSTALLED
- [x] Update loadServeur to restore installationType
- [x] Update resetForm to reset installationType

### Step 2: Update serveur-form.component.html ✅
- [x] Add radio buttons for "Installé" / "Réservé" selection
- [x] Update max attribute to 42
- [x] Add conditional service field validation
- [x] Add hint text for reserved type

### Step 3: Update serveur-form.component.scss ✅
- [x] Add styles for radio buttons (.radio-group, .radio-option)
- [x] Add full-width variant for form-group

### Step 4: Update salle-view.component.ts ✅
- [x] Update buildFullUList to default to 42
- [x] Add getRackUCount() method
- [x] Update getOccupancyPercent to use getRackUCount()
- [x] Update onRackClick to use getRackUCount()
- [x] Update loadAll to use getRackUCount()

### Step 5: Update salle-view.component.html ✅
- [x] Update rack-body to show 42 U (slice(0, 42))
- [x] Update modal rack meta to use getRackUCount()
- [x] Update footer stats to use getRackUCount()
- [x] Update chassis footer to use getRackUCount()

### Step 6: Build Verification ✅
- [x] Angular server starts without errors

## Summary of Changes:

1. **Serveur Form - Installation Type Selection:**
   - Added two radio button options: "Serveur Installé" and "Place Réservée"
   - Only one can be selected at a time
   - When "Réservé" is selected, service field becomes optional
   - When "Installé" is selected, service is required

2. **U Position Count:**
   - Changed from 47 U to 42 U per rack
   - U1 now displays at the bottom, U42 at the top (reversed order)

3. **Salle View:**
   - Updated to consistently use 42 U
   - Shows server services in rack detail view
   - Displays reserved and occupied states properly

