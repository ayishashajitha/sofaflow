from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("orders", "0002_alter_sofaorder_order_status"),
    ]

    operations = [
        migrations.AlterField(
            model_name="sofaorder",
            name="sofa_category",
            field=models.CharField(
                choices=[
                    ("sectional", "Sectional"),
                    ("corner_sofa", "Corner sofa"),
                    ("l_shape_sofa", "L shape sofa"),
                    ("sofa_bed", "Sofa bed"),
                    ("sofa_cum_bed", "Sofa cum bed"),
                    ("recliner", "Recliner"),
                    ("loveseat", "Loveseat"),
                    ("wooden_sofa", "Wooden sofa"),
                    ("custom", "Custom design"),
                    ("other", "Other"),
                ],
                max_length=20,
            ),
        ),
    ]
