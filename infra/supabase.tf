terraform {
  required_version = ">= 1.5"
  required_providers {
    supabase = {
      source = "supabase/supabase"
    }
  }
}

# Set SUPABASE_ACCESS_TOKEN in the environment.
provider "supabase" {}

variable "organization_id" { type = string }
variable "environment" {
  type = string
  validation {
    condition = contains(["staging", "production"], var.environment)
    error_message = "Choose staging or production."
  }
}
variable "region" { type = string }
variable "database_password" {
  type = string
  sensitive = true
}
resource "supabase_project" "zikomo" {
  organization_id = var.organization_id
  name = "zikomo-${var.environment}"
  region = var.region
  database_password = var.database_password
}
output "project_id" { value = supabase_project.zikomo.id }
